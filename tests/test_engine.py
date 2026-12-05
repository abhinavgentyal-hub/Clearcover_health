"""Unit tests for ClearCover scoring, pricing, auditing, and claim simulation."""

import unittest

from clearcover.data_loader import load_catalog
from clearcover.engine import (
    audit_existing_policy,
    compare_plans,
    estimate_premium,
    recommend_cover,
    recommend_plans,
    score_plan,
    simulate_claim,
)


class EngineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load_catalog()

    def test_recommend_cover_metro_family(self):
        members = [
            {"relation": "self", "age": 34},
            {"relation": "spouse", "age": 32},
            {"relation": "child", "age": 4},
        ]
        res = recommend_cover(self.catalog, members, "Mumbai", planning_child=False)
        self.assertEqual(res["explain"]["tier"], "metro")
        self.assertGreaterEqual(res["recommended_si"], 20)
        self.assertTrue(len(res["affordability"]["rungs"]) >= 6)

    def test_estimate_premium_breakdown_is_transparent(self):
        plan = self.catalog.plans_by_id[102]  # Niva Bupa ReAssure 2.0
        est_z1 = estimate_premium(self.catalog, plan, [{"relation": "self", "age": 30}], "Mumbai", 10)
        est_z3 = estimate_premium(self.catalog, plan, [{"relation": "self", "age": 30}], "Lucknow", 10)
        self.assertGreater(est_z1["annual_inr"], est_z3["annual_inr"])
        self.assertEqual(est_z1["breakdown"]["gst_pct"], 0)
        self.assertEqual(est_z1["breakdown"]["zone"], "zone_1")

    def test_hospital_bill_simulator_catches_room_rent_proportionate_deduction(self):
        good_plan = self.catalog.plans_by_id[101]  # Optima Secure (no room cap, consumables covered)
        capped_plan = self.catalog.plans_by_id[121]  # New India Mediclaim Legacy (1% room cap + no consumables)
        scenario = self.catalog.rules["claim_scenarios"][0]  # ₹4.5L, ₹12k/day room

        sim_good = simulate_claim(good_plan, 10, scenario, eldest_age=35)
        sim_capped = simulate_claim(capped_plan, 10, scenario, eldest_age=35)

        self.assertEqual(sim_good["you_pay_inr"], 0)
        self.assertEqual(sim_good["insurer_pays_inr"], 450000)
        self.assertGreater(sim_capped["you_pay_inr"], 50000)
        self.assertLess(sim_capped["insurer_pays_inr"], sim_good["insurer_pays_inr"])

    def test_hospital_bill_simulator_second_claim_restoration(self):
        unlimited_plan = self.catalog.plans_by_id[102]
        no_restore_plan = self.catalog.plans_by_id[117]  # Arogya Sanjeevani
        second_claim = self.catalog.rules["claim_scenarios"][3]

        sim_ok = simulate_claim(unlimited_plan, 10, second_claim, eldest_age=35)
        sim_zero = simulate_claim(no_restore_plan, 10, second_claim, eldest_age=35)

        self.assertGreater(sim_ok["insurer_pays_inr"], 500000)
        self.assertEqual(sim_zero["insurer_pays_inr"], 0)

    def test_excluding_rows_recalculates_score(self):
        plan = self.catalog.plans_by_id[101]
        members = [{"relation": "self", "age": 30}]
        base = score_plan(self.catalog, plan, members, "Mumbai", 10)
        # Excluding Maternity Benefits (which is 0.0 on Optima Secure) should improve score
        without_mat = score_plan(self.catalog, plan, members, "Mumbai", 10, excluded_rows=["Maternity Benefits"])
        self.assertGreaterEqual(without_mat["score_100"], base["score_100"])

    def test_recommend_plans_orders_by_score(self):
        res = recommend_plans(self.catalog, [{"relation": "self", "age": 30}], "Bengaluru", budget=15000)
        scores = [p["score_100"] for p in res["plans"]]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertTrue(len(res["top_picks"]) == 3)

    def test_audit_legacy_policy_suggests_porting_with_credit(self):
        audit = audit_existing_policy(
            self.catalog,
            current_plan_id=120,  # Legacy Family Health Optima (withdrawn, room-capped)
            members=[{"relation": "self", "age": 42}, {"relation": "spouse", "age": 40}],
            city_name="Delhi",
            si_lakhs=10,
            actual_premium=22000,
            tenure_years=3,
        )
        self.assertEqual(audit["verdict"], "Consider Porting")
        self.assertEqual(audit["current"]["premium_inr"], 22000)
        self.assertTrue(any("Portability" in r["title"] for r in audit["reasons"]))
        self.assertIsNotNone(audit["topup_combo"])

    def test_compare_plans_identifies_differences(self):
        cmp_res = compare_plans(
            self.catalog,
            [101, 106, 117],
            [{"relation": "self", "age": 32}],
            "Pune",
            10,
        )
        self.assertEqual(len(cmp_res["plans"]), 3)
        self.assertIn("Room Rent", cmp_res["diff_rows"])
        self.assertIn("Maternity Benefits", cmp_res["diff_rows"])


if __name__ == "__main__":
    unittest.main()
