"""Unit tests for local PyMuPDF policy schedule parser."""

import unittest

import pymupdf

from clearcover.data_loader import load_catalog
from clearcover.parser import extract_text_from_pdf, parse_policy_text


class ParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load_catalog()

    def test_parse_policy_text_extracts_fields_and_clauses(self):
        sample = """
        POLICY SCHEDULE - HEALTH INSURANCE
        Insurer: HDFC ERGO General Insurance Company Ltd.
        Product: Optima Secure
        Basic Sum Insured: Rs. 15,00,000
        Total Premium Paid: Rs. 19,450
        Address: Andheri West, Mumbai, Maharashtra
        Insured Member: Self, Age: 34
        Pre-Existing Disease Waiting Period: 36 months. Automatic Restoration available.
        """
        out = parse_policy_text(self.catalog, sample)
        self.assertEqual(out["insurer_id"], "hdfc_ergo")
        self.assertEqual(out["plan_id"], 101)
        self.assertEqual(out["si_lakhs"], 15.0)
        self.assertEqual(out["premium_inr"], 19450)
        self.assertEqual(out["city"], "Mumbai")
        self.assertEqual(out["self_age"], 34)
        self.assertTrue(len(out["detected_clauses"]) >= 2)

    def test_extract_text_from_in_memory_pdf(self):
        doc = pymupdf.open()
        page = doc.new_page()
        page.insert_text(
            (72, 72),
            "Niva Bupa Health Insurance\nPlan: ReAssure 2.0 Titanium+\n"
            "Sum Insured: 10 Lakhs\nAnnual Premium: Rs. 14200\nCity: Bengaluru\nAge: 31\n"
            "Room Rent: 1% of Sum Insured with proportionate deduction.",
        )
        pdf_bytes = doc.tobytes()
        doc.close()

        extracted = extract_text_from_pdf(pdf_bytes)
        parsed = parse_policy_text(self.catalog, extracted)
        self.assertEqual(parsed["insurer_id"], "niva_bupa")
        self.assertEqual(parsed["plan_id"], 102)
        self.assertEqual(parsed["si_lakhs"], 10.0)
        self.assertEqual(parsed["city"], "Bengaluru")
        self.assertTrue(any("room rent" in c.lower() for c in parsed["detected_clauses"]))


if __name__ == "__main__":
    unittest.main()
