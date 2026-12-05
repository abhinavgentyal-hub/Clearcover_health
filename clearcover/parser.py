"""Local, privacy-preserving policy schedule parser (PDF via PyMuPDF or raw text)."""

from __future__ import annotations

import re
from typing import Any

import pymupdf

from .data_loader import Catalog

INSURER_ALIASES: dict[str, list[str]] = {
    "hdfc_ergo": ["hdfc ergo", "hdfc-ergo", "apollo munich"],
    "niva_bupa": ["niva bupa", "max bupa"],
    "care_health": ["care health", "religare health"],
    "star_health": ["star health"],
    "aditya_birla": ["aditya birla"],
    "icici_lombard": ["icici lombard"],
    "tata_aig": ["tata aig"],
    "manipal_cigna": ["manipalcigna", "manipal cigna", "cigna ttk"],
    "bajaj_general": ["bajaj allianz", "bajaj general"],
    "acko": ["acko general", "acko health", "acko"],
    "go_digit": ["go digit", "digit insurance"],
    "sbi_general": ["sbi general"],
    "new_india": ["new india assurance", "the new india"],
    "national_ins": ["national insurance"],
}


def extract_text_from_pdf(pdf_bytes: bytes, max_pages: int = 8) -> str:
    """Extract text from up to `max_pages` of an in-memory PDF without touching disk."""
    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    try:
        chunks = []
        for i in range(min(len(doc), max_pages)):
            chunks.append(doc[i].get_text("text"))
        return "\n".join(chunks)
    finally:
        doc.close()


def _parse_inr_amount(raw: str) -> float | None:
    cleaned = raw.replace(",", "").strip()
    try:
        return float(cleaned)
    except ValueError:
        return None


def _detect_si_lakhs(text: str) -> float | None:
    # Look near "Sum Insured" / "Cover Amount"
    patterns = [
        r"(?:basic\s+)?sum\s+insured[^0-9₹\n]{0,30}(?:₹|rs\.?|inr)?\s*([0-9]+(?:\.[0-9]+)?)\s*(?:lakh|lac|lacs|lakhs|l)\b",
        r"(?:basic\s+)?sum\s+insured[^0-9₹\n]{0,30}(?:₹|rs\.?|inr)?\s*([0-9]+(?:\.[0-9]+)?)\s*(?:crore|cr)\b",
        r"(?:basic\s+)?sum\s+insured[^0-9₹\n]{0,30}(?:₹|rs\.?|inr)?\s*([0-9][0-9,]{4,10})",
    ]
    for idx, pat in enumerate(patterns):
        m = re.search(pat, text, flags=re.IGNORECASE)
        if not m:
            continue
        val = _parse_inr_amount(m.group(1))
        if val is None:
            continue
        if idx == 0:
            return val
        if idx == 1:
            return val * 100.0
        if val >= 100_000:
            return round(val / 100_000.0, 2)
    return None


def _detect_premium_inr(text: str) -> int | None:
    patterns = [
        r"(?:total|gross|annual|net|payable)\s+premium[^0-9₹\n]{0,30}(?:₹|rs\.?|inr)?\s*([0-9][0-9,]{2,8})(?:\.\d{1,2})?",
        r"premium\s+(?:paid|amount)[^0-9₹\n]{0,25}(?:₹|rs\.?|inr)?\s*([0-9][0-9,]{2,8})(?:\.\d{1,2})?",
    ]
    for pat in patterns:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            val = _parse_inr_amount(m.group(1))
            if val and 500 <= val <= 500_000:
                return int(round(val))
    return None


def _detect_clauses(text: str) -> list[str]:
    low = text.lower()
    notes: list[str] = []
    if re.search(r"room\s*rent[^.\n]{0,50}(1%|2%|capped|limit|single\s+private|twin\s+sharing)", low):
        notes.append("Mentions a room rent limit/category restriction — check for proportionate deduction.")
    if re.search(r"proportionate\s+deduction", low):
        notes.append("Explicitly references proportionate deduction on associated medical expenses.")
    if re.search(r"co-?pay(?:ment)?[^.\n]{0,40}(\d{1,2}\s*%)", low):
        notes.append("Mentions a co-payment percentage clause.")
    if re.search(r"(?:pre-?existing|ped)[^.\n]{0,40}(24|36|48)\s*months?", low):
        notes.append("Specifies a Pre-Existing Disease (PED) waiting period.")
    if re.search(r"restor(?:e|ation)|reassure|refill|reload", low):
        notes.append("Includes Sum Insured restoration / refill wording.")
    return notes


def parse_policy_text(catalog: Catalog, text: str) -> dict[str, Any]:
    """Extract insurer, plan, sum insured, premium, city, members, and fine-print flags from text."""
    low = text.lower()
    if len(low.strip()) < 15:
        raise ValueError("Document contains too little readable text. If it is a scanned image PDF, enter details manually below.")

    insurer_id = None
    for iid, aliases in INSURER_ALIASES.items():
        if any(a in low for a in aliases):
            insurer_id = iid
            break

    plan_id = None
    best_len = 0
    for p in catalog.plans:
        if insurer_id and p["insurer_id"] != insurer_id:
            continue
        for candidate in (p["variant"], p["plan_name"]):
            cl = candidate.lower()
            if cl in low and len(cl) > best_len:
                best_len = len(cl)
                plan_id = p["id"]
                insurer_id = insurer_id or p["insurer_id"]

    si_lakhs = _detect_si_lakhs(text)
    premium = _detect_premium_inr(text)

    city = None
    for c in catalog.cities:
        if re.search(rf"\b{re.escape(c['city'].lower())}\b", low):
            city = c["city"]
            break

    # Detect member ages if structured like "Self ... 34" or "Age: 34"
    ages = [int(a) for a in re.findall(r"\bage\s*[:\-]?\s*(\d{1,2})\b", low) if 1 <= int(a) <= 99]
    self_age = next((a for a in ages if a >= 18), None)

    found = []
    if insurer_id:
        found.append("insurer")
    if plan_id:
        found.append("plan")
    if si_lakhs:
        found.append("sum_insured")
    if premium:
        found.append("premium")
    if city:
        found.append("city")
    if self_age:
        found.append("age")

    missing = [f for f in ("insurer", "plan", "sum_insured", "city", "age") if f not in found]

    return {
        "insurer_id": insurer_id,
        "plan_id": plan_id,
        "si_lakhs": si_lakhs,
        "premium_inr": premium,
        "city": city,
        "self_age": self_age,
        "found": found,
        "missing": missing,
        "detected_clauses": _detect_clauses(text),
        "text_chars": len(text.strip()),
    }
