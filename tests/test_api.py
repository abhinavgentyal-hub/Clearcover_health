"""End-to-end HTTP tests against the live Starlette ASGI server."""

import socket
import threading
import time
import unittest

import pymupdf
import requests
import uvicorn

from clearcover.app import create_app


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class ApiIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.port = _free_port()
        cls.base = f"http://127.0.0.1:{cls.port}"
        app = create_app()
        config = uvicorn.Config(app, host="127.0.0.1", port=cls.port, log_level="error")
        cls.server = uvicorn.Server(config)
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()

        for _ in range(40):
            try:
                r = requests.get(f"{cls.base}/api/health", timeout=1)
                if r.status_code == 200:
                    break
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        cls.server.should_exit = True
        cls.thread.join(timeout=3)

    def test_index_and_static_assets_serve_without_login(self):
        r = requests.get(f"{self.base}/", timeout=3)
        self.assertEqual(r.status_code, 200)
        self.assertIn("ClearCover", r.text)

        css = requests.get(f"{self.base}/static/styles.css", timeout=3)
        self.assertEqual(css.status_code, 200)

    def test_meta_recommend_audit_compare_and_simulate(self):
        meta = requests.get(f"{self.base}/api/meta", timeout=3)
        self.assertEqual(meta.status_code, 200)
        self.assertGreaterEqual(meta.json()["stats"]["plans"], 20)

        rec = requests.post(
            f"{self.base}/api/recommend",
            json={"members": [{"relation": "self", "age": 32}], "city": "Mumbai", "budget": 20000},
            timeout=3,
        )
        self.assertEqual(rec.status_code, 200)
        self.assertEqual(len(rec.json()["top_picks"]), 3)

        audit = requests.post(
            f"{self.base}/api/audit",
            json={"plan_id": 120, "si_lakhs": 10, "city": "Delhi", "tenure_years": 2},
            timeout=3,
        )
        self.assertEqual(audit.status_code, 200)
        self.assertEqual(audit.json()["verdict"], "Consider Porting")

        cmp_res = requests.post(
            f"{self.base}/api/compare",
            json={"plan_ids": [101, 102, 117], "city": "Pune", "si_lakhs": 10},
            timeout=3,
        )
        self.assertEqual(cmp_res.status_code, 200)
        self.assertIn("Room Rent", cmp_res.json()["diff_rows"])

        sim = requests.post(
            f"{self.base}/api/simulate-claim",
            json={"plan_ids": [101, 121], "si_lakhs": 10, "scenario_id": "cardiac_private"},
            timeout=3,
        )
        self.assertEqual(sim.status_code, 200)
        self.assertEqual(len(sim.json()["results"]), 2)

    def test_multipart_pdf_upload_endpoint(self):
        doc = pymupdf.open()
        page = doc.new_page()
        page.insert_text(
            (72, 72),
            "Star Health and Allied Insurance\nFamily Health Optima\nSum Insured: Rs. 10,00,000\n"
            "Total Premium: Rs. 18500\nCity: Chennai\nAge: 41",
        )
        pdf_bytes = doc.tobytes()
        doc.close()

        resp = requests.post(
            f"{self.base}/api/parse-policy",
            files={"file": ("policy.pdf", pdf_bytes, "application/pdf")},
            timeout=5,
        )
        self.assertEqual(resp.status_code, 200)
        payload = resp.json()
        self.assertEqual(payload["insurer_id"], "star_health")
        self.assertEqual(payload["plan_id"], 120)
        self.assertEqual(payload["city"], "Chennai")


if __name__ == "__main__":
    unittest.main()
