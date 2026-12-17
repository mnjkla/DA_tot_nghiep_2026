# -*- coding: utf-8 -*-
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import HTTPException
from forecast_service import (
    get_model_metadata,
    predict_product_30d_demand,
)
from main import get_bi_stock_demand_forecast, retrain_bi_demand_forecast


class TestMLDemandForecast(unittest.TestCase):
    def test_metadata_and_model_comparison_present(self):
        meta = get_model_metadata()
        self.assertIsNotNone(meta)
        self.assertIn(meta["best_model"], ["HistGradientBoostingRegressor", "RandomForestRegressor", "Ridge"])
        self.assertEqual(len(meta["model_comparison"]), 3)
        self.assertGreater(meta["metrics"]["mae"], 0)
        self.assertGreater(meta["metrics"]["rmse"], 0)
        self.assertGreater(meta["metrics"]["mape_pct"], 0)
        self.assertEqual(meta["data_source"]["total_days"], 731)

    def test_inference_known_sku_and_cold_start_fallback(self):
        known = predict_product_30d_demand("SP01", sold_qty_total=120)
        self.assertTrue(known["prediction_source"].startswith("ML_"))
        self.assertGreater(known["forecast_demand_30d"], 0)
        self.assertGreater(known["safety_stock"], 0)
        self.assertGreater(known["reorder_point"], known["safety_stock"])

        cold = predict_product_30d_demand("SP_COLD_START_TEST", sold_qty_total=100, fallback_baseline=500)
        self.assertEqual(cold["prediction_source"], "HEURISTIC_FALLBACK")
        self.assertEqual(cold["forecast_demand_30d"], 500)

    def test_bi_stock_demand_forecast_api_contract(self):
        res = get_bi_stock_demand_forecast()
        self.assertIn("data", res)
        self.assertIn("model_info", res)
        self.assertGreaterEqual(len(res["data"]), 1)
        row = res["data"][0]
        for key in (
            "projected_demand_30d",
            "forecast_demand_30d",
            "gap_quantity",
            "alert_level",
            "unit",
            "safety_stock",
            "reorder_point",
            "prediction_source",
        ):
            self.assertIn(key, row)

    def test_retrain_rbac_guard_and_admin_access(self):
        with self.assertRaises(HTTPException) as ctx:
            retrain_bi_demand_forecast(authorization="Bearer token_DAI_LY_99_daily1")
        self.assertEqual(ctx.exception.status_code, 403)

        ok = retrain_bi_demand_forecast(authorization="Bearer token_ADMIN_1_admin")
        self.assertTrue(ok["success"])
        self.assertIn("model_info", ok)


if __name__ == "__main__":
    unittest.main()
