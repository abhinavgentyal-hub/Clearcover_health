# Contributing to ClearCover

Contributions to keep policy terms, IRDAI Claim Settlement Ratios, and rate-card benchmarks accurate are welcome!

## Adding or Updating a Health Insurance Plan

1. Edit `data/plans.json` (and `data/insurers.json` if adding a new insurer).
2. Always include:
   - `brochure_url`: Official insurer product page or policy wording URL.
   - `rate_source` and `last_verified`: Clear attribution and verification month (`YYYY-MM`).
   - Machine-readable `rules` (`room_rent_type`, `proportionate_deduction`, `copay_pct`, `senior_copay_pct`, `ped_waiting_months`, `restoration_type`, `consumables_covered`, `modern_treatment_full`, etc.) so the Hospital Bill Simulator stays accurate.
   - All 20 `factors` entries matching `data/cover_rules.json`.
3. Never commit personal customer policy PDFs or PII.

## Running the Test Suite

```bash
python -m unittest discover -s tests -v
```
