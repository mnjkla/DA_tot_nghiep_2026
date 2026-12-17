# -*- coding: utf-8 -*-
"""
ML Demand Forecasting Service (GD_09)
- Huấn luyện và đánh giá 3 mô hình scikit-learn (HistGradientBoostingRegressor, RandomForestRegressor, Ridge)
  trên dữ liệu lịch sử 731 ngày từ erp_dataset_csv/ (2024-2025).
- Dự báo trực tiếp tổng nhu cầu 30 ngày tới (Direct 30-day Horizon).
- Tính Tồn kho an toàn (Safety Stock: SS = Z * sigma_d * sqrt(L)) và Điểm đặt hàng lại (ROP = d_tb * L + SS).
- Hỗ trợ suy luận live kết hợp fallback heuristic an toàn cho sản phẩm mới (cold-start).
"""

import json
import math
import os
import threading
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Tuple

os.environ.setdefault("LOKY_MAX_CPU_COUNT", str(os.cpu_count() or 4))

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, ".."))
DATASET_DIR = os.path.join(PROJECT_ROOT, "erp_dataset_csv")
MODEL_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.path.join(MODEL_DIR, "demand_forecast.joblib")
METRICS_PATH = os.path.join(MODEL_DIR, "demand_forecast_metrics.json")

SERVICE_LEVEL_Z = 1.65  # 95% service level
DEFAULT_LEAD_TIME_DAYS = 3

FEATURE_NUM_COLS = [
    "month",
    "dayofweek",
    "dayofyear",
    "quarter",
    "is_weekend",
    "is_tet_season",
    "is_mid_autumn",
    "month_sin",
    "month_cos",
    "dow_sin",
    "dow_cos",
    "lag_1",
    "lag_7",
    "lag_14",
    "lag_30",
    "rolling_mean_7",
    "rolling_mean_14",
    "rolling_mean_30",
    "rolling_std_30",
    "trend_ratio",
]
FEATURE_CAT_COLS = ["product_code"]
ALL_FEATURE_COLS = FEATURE_CAT_COLS + FEATURE_NUM_COLS

_MODEL_LOCK = threading.Lock()
_CACHED_BUNDLE: Optional[Dict[str, Any]] = None


def load_csv_daily_demand(dataset_dir: str = DATASET_DIR) -> Tuple[pd.DataFrame, Dict[str, int]]:
    """Đọc dữ liệu bán hàng hoàn thành từ erp_dataset_csv và dựng lưới ngày liên tục theo từng SKU."""
    orders_path = os.path.join(dataset_dir, "sales_orders.csv")
    details_path = os.path.join(dataset_dir, "sales_order_details.csv")
    products_path = os.path.join(dataset_dir, "products.csv")

    orders = pd.read_csv(orders_path)
    details = pd.read_csv(details_path)
    products = pd.read_csv(products_path)

    completed = orders[orders["order_status"] == "COMPLETED"][["sales_order_id", "order_date"]]
    merged = details.merge(completed, on="sales_order_id", how="inner")
    merged["order_day"] = pd.to_datetime(merged["order_date"]).dt.normalize()

    daily_agg = (
        merged.groupby(["order_day", "product_id"], as_index=False)["quantity"]
        .sum()
        .rename(columns={"product_id": "product_code", "order_day": "date", "quantity": "qty"})
    )

    min_day = daily_agg["date"].min()
    max_day = daily_agg["date"].max()
    all_dates = pd.date_range(min_day, max_day, freq="D")
    sku_codes = sorted(products["product_id"].astype(str).unique().tolist())

    grid = pd.MultiIndex.from_product([all_dates, sku_codes], names=["date", "product_code"]).to_frame(index=False)
    daily_df = grid.merge(daily_agg, on=["date", "product_code"], how="left")
    daily_df["qty"] = daily_df["qty"].fillna(0.0).astype(float)
    daily_df = daily_df.sort_values(["product_code", "date"]).reset_index(drop=True)

    lead_times = {
        str(row["product_id"]): int(row.get("lead_time_days") or DEFAULT_LEAD_TIME_DAYS)
        for _, row in products.iterrows()
    }
    return daily_df, lead_times


def _calendar_features(dt_series: pd.Series) -> pd.DataFrame:
    month = dt_series.dt.month
    dow = dt_series.dt.dayofweek
    return pd.DataFrame(
        {
            "month": month.astype(float),
            "dayofweek": dow.astype(float),
            "dayofyear": dt_series.dt.dayofyear.astype(float),
            "quarter": dt_series.dt.quarter.astype(float),
            "is_weekend": dow.isin([5, 6]).astype(float),
            "is_tet_season": month.isin([1, 2, 12]).astype(float),
            "is_mid_autumn": month.isin([8, 9]).astype(float),
            "month_sin": np.sin(2.0 * np.pi * month / 12.0),
            "month_cos": np.cos(2.0 * np.pi * month / 12.0),
            "dow_sin": np.sin(2.0 * np.pi * dow / 7.0),
            "dow_cos": np.cos(2.0 * np.pi * dow / 7.0),
        },
        index=dt_series.index,
    )


def build_feature_frame(daily_df: pd.DataFrame) -> pd.DataFrame:
    """Tạo bộ đặc trưng nhân quả (lag, rolling, mùa vụ) và mục tiêu 30 ngày tới (target_next_30d)."""
    frames = []
    for sku, grp in daily_df.groupby("product_code", sort=True):
        g = grp.sort_values("date").copy()
        q = g["qty"]

        cal = _calendar_features(g["date"])
        for col in cal.columns:
            g[col] = cal[col]

        g["lag_1"] = q.shift(1)
        g["lag_7"] = q.shift(7)
        g["lag_14"] = q.shift(14)
        g["lag_30"] = q.shift(30)
        g["rolling_mean_7"] = q.rolling(7).mean()
        g["rolling_mean_14"] = q.rolling(14).mean()
        g["rolling_mean_30"] = q.rolling(30).mean()
        g["rolling_std_30"] = q.rolling(30).std().fillna(0.0)
        g["trend_ratio"] = g["rolling_mean_7"] / (g["rolling_mean_30"] + 1.0)

        # Tổng nhu cầu 30 ngày tiếp theo [t+1 .. t+30], không rò rỉ dữ liệu hiện tại
        g["target_next_30d"] = q.rolling(30).sum().shift(-30)
        frames.append(g)

    full = pd.concat(frames, ignore_index=True)
    return full


def _make_preprocessor(scale_numeric: bool = False) -> ColumnTransformer:
    num_transformer: Any = StandardScaler() if scale_numeric else "passthrough"
    return ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), FEATURE_CAT_COLS),
            ("num", num_transformer, FEATURE_NUM_COLS),
        ]
    )


def _compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    y_pred_clipped = np.maximum(y_pred, 0.0)
    mae = float(mean_absolute_error(y_true, y_pred_clipped))
    rmse = float(math.sqrt(mean_squared_error(y_true, y_pred_clipped)))
    denom = np.maximum(y_true, 1.0)
    mape = float(np.mean(np.abs(y_true - y_pred_clipped) / denom) * 100.0)
    r2 = float(r2_score(y_true, y_pred_clipped))
    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "mape_pct": round(mape, 2),
        "r2": round(r2, 4),
    }


def _candidate_pipelines() -> Dict[str, Pipeline]:
    return {
        "HistGradientBoostingRegressor": Pipeline(
            steps=[
                ("prep", _make_preprocessor(scale_numeric=False)),
                (
                    "reg",
                    HistGradientBoostingRegressor(
                        max_iter=220,
                        learning_rate=0.05,
                        max_depth=5,
                        min_samples_leaf=20,
                        l2_regularization=1.0,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "RandomForestRegressor": Pipeline(
            steps=[
                ("prep", _make_preprocessor(scale_numeric=False)),
                (
                    "reg",
                    RandomForestRegressor(
                        n_estimators=160,
                        max_depth=10,
                        min_samples_leaf=5,
                        random_state=42,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
        "Ridge": Pipeline(
            steps=[
                ("prep", _make_preprocessor(scale_numeric=True)),
                ("reg", Ridge(alpha=10.0)),
            ]
        ),
    }


def train_forecast_models(
    dataset_dir: str = DATASET_DIR,
    model_path: str = MODEL_PATH,
    metrics_path: str = METRICS_PATH,
) -> Dict[str, Any]:
    """Huấn luyện, đánh giá trên tập hold-out thời gian, chọn mô hình tốt nhất và lưu artifact."""
    global _CACHED_BUNDLE

    daily_df, lead_times = load_csv_daily_demand(dataset_dir)
    feat_df = build_feature_frame(daily_df)
    valid_df = feat_df.dropna(subset=ALL_FEATURE_COLS + ["target_next_30d"]).copy()

    # Chia theo thời gian: Train < 2025-09-01, Validation >= 2025-09-01
    split_date = pd.Timestamp("2025-09-01")
    train_df = valid_df[valid_df["date"] < split_date]
    val_df = valid_df[valid_df["date"] >= split_date]

    X_train, y_train = train_df[ALL_FEATURE_COLS], train_df["target_next_30d"].values
    X_val, y_val = val_df[ALL_FEATURE_COLS], val_df["target_next_30d"].values

    candidates = _candidate_pipelines()
    benchmark: List[Dict[str, Any]] = []
    for name, pipe in candidates.items():
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_val)
        m = _compute_metrics(y_val, preds)
        benchmark.append({"model_name": name, **m})

    benchmark.sort(key=lambda item: (item["rmse"], item["mape_pct"]))
    best_entry = benchmark[0]
    best_name = best_entry["model_name"]

    # Huấn luyện lại mô hình chiến thắng trên toàn bộ dữ liệu hợp lệ (2024–2025)
    best_pipe = _candidate_pipelines()[best_name]
    best_pipe.fit(valid_df[ALL_FEATURE_COLS], valid_df["target_next_30d"].values)

    # Lưu thống kê nền & lịch sử cuối kỳ theo từng SKU để suy luận + tính SS/ROP
    sku_profiles: Dict[str, Dict[str, Any]] = {}
    for sku, grp in daily_df.groupby("product_code", sort=True):
        g = grp.sort_values("date")
        qty_arr = g["qty"].values.astype(float)
        d_tb = float(np.mean(qty_arr))
        sigma_d = float(np.std(qty_arr))
        lead_time = int(lead_times.get(sku, DEFAULT_LEAD_TIME_DAYS))
        safety_stock = round(SERVICE_LEVEL_Z * sigma_d * math.sqrt(lead_time))
        reorder_point = round(d_tb * lead_time + safety_stock)

        # Lưu 30 ngày cùng tháng của năm gần nhất (phòng khi DB live quá thưa dữ liệu seed)
        monthly_tail: Dict[int, List[float]] = {}
        for m_idx in range(1, 13):
            sub = g[g["date"].dt.month == m_idx]["qty"].tail(30).tolist()
            if len(sub) < 30:
                sub = qty_arr[-30:].tolist()
            monthly_tail[m_idx] = [float(x) for x in sub]

        sku_profiles[sku] = {
            "daily_mean": round(d_tb, 2),
            "daily_std": round(sigma_d, 2),
            "lead_time_days": lead_time,
            "safety_stock": int(safety_stock),
            "reorder_point": int(reorder_point),
            "monthly_tail": monthly_tail,
            "last_30_days": [float(x) for x in qty_arr[-30:]],
        }

    metadata = {
        "trained_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "framework": "scikit-learn",
        "horizon_days": 30,
        "data_source": {
            "primary_training_csv": "erp_dataset_csv/ (sales_orders.csv, sales_order_details.csv, products.csv)",
            "date_range": f"{daily_df['date'].min().strftime('%Y-%m-%d')} -> {daily_df['date'].max().strftime('%Y-%m-%d')}",
            "total_days": int(daily_df["date"].nunique()),
            "total_training_samples": int(len(valid_df)),
            "train_samples": int(len(train_df)),
            "validation_samples": int(len(val_df)),
            "validation_split_date": "2025-09-01",
            "sku_count": len(sku_profiles),
        },
        "best_model": best_name,
        "metrics": {
            "mae": best_entry["mae"],
            "rmse": best_entry["rmse"],
            "mape_pct": best_entry["mape_pct"],
            "r2": best_entry["r2"],
        },
        "model_comparison": benchmark,
        "inventory_formula": {
            "service_level_z": SERVICE_LEVEL_Z,
            "safety_stock": "Z * sigma_d * sqrt(lead_time_days)",
            "reorder_point": "d_tb * lead_time_days + SS",
        },
    }

    bundle = {
        "pipeline": best_pipe,
        "metadata": metadata,
        "sku_profiles": sku_profiles,
    }

    os.makedirs(os.path.dirname(model_path), exist_ok=True)
    joblib.dump(bundle, model_path)
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    with _MODEL_LOCK:
        _CACHED_BUNDLE = bundle

    return metadata


def load_forecast_bundle(auto_train: bool = True) -> Optional[Dict[str, Any]]:
    """Tải mô hình đã huấn luyện (cache trong bộ nhớ)."""
    global _CACHED_BUNDLE
    with _MODEL_LOCK:
        if _CACHED_BUNDLE is not None:
            return _CACHED_BUNDLE
        if os.path.exists(MODEL_PATH):
            _CACHED_BUNDLE = joblib.load(MODEL_PATH)
            return _CACHED_BUNDLE

    if auto_train and os.path.exists(os.path.join(DATASET_DIR, "sales_orders.csv")):
        train_forecast_models()
        return _CACHED_BUNDLE
    return None


def get_model_metadata() -> Optional[Dict[str, Any]]:
    """Trả về thông tin đánh giá mô hình hiện tại (MAE, RMSE, MAPE, nguồn dữ liệu)."""
    bundle = load_forecast_bundle(auto_train=True)
    if bundle:
        return bundle.get("metadata")
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return None


def _build_inference_row(
    product_code: str,
    ref_day: date,
    history_30d: List[float],
) -> pd.DataFrame:
    arr = np.array(history_30d[-30:], dtype=float)
    if len(arr) < 30:
        pad_val = float(np.mean(arr)) if len(arr) > 0 else 0.0
        arr = np.pad(arr, (30 - len(arr), 0), constant_values=pad_val)

    dt_series = pd.Series([pd.Timestamp(ref_day)])
    cal = _calendar_features(dt_series).iloc[0].to_dict()

    row = {
        "product_code": product_code,
        **cal,
        "lag_1": float(arr[-1]),
        "lag_7": float(arr[-7]),
        "lag_14": float(arr[-14]),
        "lag_30": float(arr[0]),
        "rolling_mean_7": float(np.mean(arr[-7:])),
        "rolling_mean_14": float(np.mean(arr[-14:])),
        "rolling_mean_30": float(np.mean(arr)),
        "rolling_std_30": float(np.std(arr)),
        "trend_ratio": float(np.mean(arr[-7:]) / (np.mean(arr) + 1.0)),
    }
    return pd.DataFrame([row], columns=ALL_FEATURE_COLS)


def predict_product_30d_demand(
    product_code: str,
    live_recent_30d: Optional[List[float]] = None,
    sold_qty_total: int = 0,
    fallback_baseline: int = 500,
    ref_day: Optional[date] = None,
) -> Dict[str, Any]:
    """
    Suy luận nhu cầu 30 ngày tới cho một sản phẩm:
    - Nếu sản phẩm thuộc tập đã huấn luyện (SP01–SP05): dùng model scikit-learn đã chọn.
      Nếu DB live có đủ giao dịch (>= 10 ngày phát sinh đơn trong 30 ngày gần nhất) thì dùng chuỗi live;
      ngược lại kết hợp chuỗi mùa vụ cùng kỳ của SKU đó + lượng phát sinh live để tránh suy giảm ảo trên DB seed nhỏ.
    - Nếu sản phẩm mới (cold-start, vd: e2e_pid): tự động fallback về heuristic max(baseline, sold * 1.25).
    """
    target_day = ref_day or date.today()
    bundle = load_forecast_bundle(auto_train=True)

    if bundle and product_code in bundle.get("sku_profiles", {}):
        profile = bundle["sku_profiles"][product_code]
        pipe = bundle["pipeline"]
        meta = bundle["metadata"]

        live_arr = [float(x) for x in (live_recent_30d or [])]
        active_live_days = sum(1 for x in live_arr if x > 0)

        if active_live_days >= 10 and len(live_arr) >= 30:
            hist_window = live_arr[-30:]
            data_mode = "LIVE_DB_SERIES"
            d_tb = float(np.mean(hist_window))
            sigma_d = float(np.std(hist_window))
            lead_time = int(profile["lead_time_days"])
            safety_stock = int(round(SERVICE_LEVEL_Z * sigma_d * math.sqrt(lead_time)))
            reorder_point = int(round(d_tb * lead_time + safety_stock))
        else:
            seasonal_tail = profile["monthly_tail"].get(target_day.month, profile["last_30_days"])
            if live_arr:
                # Bổ sung tác động đơn mới phát sinh trong DB live vào ngày gần nhất
                hist_window = list(seasonal_tail[-30:])
                hist_window[-1] = max(hist_window[-1], float(sum(live_arr[-7:]) / max(1, len(live_arr[-7:]))))
            else:
                hist_window = list(seasonal_tail[-30:])
            data_mode = "CSV_SEASONAL_BASELINE_PLUS_LIVE"
            safety_stock = int(profile["safety_stock"])
            reorder_point = int(profile["reorder_point"])

        X_inf = _build_inference_row(product_code, target_day, hist_window)
        pred_30d = max(1, int(round(float(pipe.predict(X_inf)[0]))))

        return {
            "forecast_demand_30d": pred_30d,
            "safety_stock": safety_stock,
            "reorder_point": reorder_point,
            "lead_time_days": int(profile["lead_time_days"]),
            "prediction_source": f"ML_{meta['best_model']}",
            "inference_data_mode": data_mode,
        }

    # Fallback heuristic cho sản phẩm mới chưa có dữ liệu lịch sử (Cold-start)
    heuristic_demand = max(int(fallback_baseline), int(sold_qty_total * 1.25))
    d_tb_est = heuristic_demand / 30.0
    sigma_est = d_tb_est * 0.35
    lead_time = DEFAULT_LEAD_TIME_DAYS
    ss_est = int(round(SERVICE_LEVEL_Z * sigma_est * math.sqrt(lead_time)))
    rop_est = int(round(d_tb_est * lead_time + ss_est))

    return {
        "forecast_demand_30d": heuristic_demand,
        "safety_stock": ss_est,
        "reorder_point": rop_est,
        "lead_time_days": lead_time,
        "prediction_source": "HEURISTIC_FALLBACK",
        "inference_data_mode": "COLD_START",
    }


if __name__ == "__main__":
    result = train_forecast_models()
    print(json.dumps(result, ensure_ascii=False, indent=2))
