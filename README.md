# ClearCover — Open-Source, Zero-Login Health Insurance Comparator

**ClearCover** is an open-source, customer-first health insurance analyzer, policy auditor, and hospital-bill simulator built to replace login-walled, lead-generation insurance workflows.

## What Makes It Customer-First (Compared to Traditional Flows)

| Pain Point in Legacy / Login-Walled Portals | How ClearCover Solves It |
| --- | --- |
| **Mandatory Mobile + OTP Gate** before seeing any scores or plans | **Zero login, zero phone number, zero spam calls.** Opens straight into the live analyzer. |
| **Hidden Premium Math** behind logins or vague "starting at ₹X" teasers | **100% open rate-card formulas** with an itemized *"See exact price math"* breakdown on every plan (Base Rate × Age Curve × City Zone × Family Multiplier × Cover Scaling, 0% GST). |
| **Linear 6-Step Quiz** before you can explore anything | **Live single-screen explorer** — adjust ages, city, cover, or priority sliders and see plans re-rank immediately. |
| **20+ Checkmarks Without Rupee Impact** | **Real Hospital Bill Simulator** — test a ₹4.5L private-room cardiac stay, cataract, maternity, or second ICU claim and see exact **Insurer Pays ₹X vs. You Pay ₹Y** (room-rent proportionate deduction, co-pay, consumables, restoration). |
| **Black-Box Weights** | **Inspectable & Editable Weights** — switch presets or drag priority sliders, or click `✕` on any comparison row to exclude it and recalculate scores live. |
| **Cloud Document Uploads** | **Local In-Memory PDF Parsing** via PyMuPDF — policy schedules are parsed in memory without saving files to disk or sending PII to third-party APIs. |

## Quick Start

Requires Python 3.11+ (tested on Python 3.14):

```bash
pip install -r requirements.txt
python run.py
```

Then open **http://127.0.0.1:8000** in your browser.

## Project Structure

- `data/` — Open, auditable JSON datasets (`insurers.json`, `cities.json`, `plans.json`, `cover_rules.json`)
- `clearcover/engine.py` — Ideal cover calculator, itemized premium estimator, weighted scorer, existing-policy auditor, and hospital-bill claim simulator
- `clearcover/parser.py` — Local PyMuPDF policy schedule text extractor and clause detector
- `clearcover/app.py` — Starlette ASGI server & JSON API
- `static/` — Zero-build modern HTML/CSS/ES-module frontend
- `tests/` — Unit & end-to-end HTTP integration tests

## Running Tests

```bash
python -m unittest discover -s tests -v
```

## Disclaimer & Transparency

ClearCover is an open-source analysis tool, **not** an insurer or broker. Premiums shown are transparent rate-card benchmark estimates unless you enter your actual policy premium; final premiums are determined by insurers after underwriting. Claim Settlement Ratios reference public IRDAI disclosures (noted as health-only for SAHIs and all-lines IRDAI figures for general insurers).

## License

MIT — see [LICENSE](LICENSE).
