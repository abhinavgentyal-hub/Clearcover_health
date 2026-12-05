"""Loads and indexes the open-source JSON insurance datasets."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class Catalog:
    """In-memory index of insurers, cities, plans, and scoring rules."""

    insurers: list[dict[str, Any]]
    insurers_by_id: dict[str, dict[str, Any]]
    cities: list[dict[str, Any]]
    cities_by_name: dict[str, dict[str, Any]]
    plans: list[dict[str, Any]]
    plans_by_id: dict[int, dict[str, Any]]
    rules: dict[str, Any]


def default_data_dir() -> Path:
    return Path(__file__).resolve().parent.parent / "data"


def load_catalog(data_dir: Path | str | None = None) -> Catalog:
    """Load JSON datasets from `data_dir` into a normalized Catalog."""
    root = Path(data_dir) if data_dir else default_data_dir()

    insurers = json.loads((root / "insurers.json").read_text(encoding="utf-8"))
    cities = json.loads((root / "cities.json").read_text(encoding="utf-8"))
    plans = json.loads((root / "plans.json").read_text(encoding="utf-8"))
    rules = json.loads((root / "cover_rules.json").read_text(encoding="utf-8"))

    return Catalog(
        insurers=insurers,
        insurers_by_id={x["id"]: x for x in insurers},
        cities=cities,
        cities_by_name={x["city"].lower(): x for x in cities},
        plans=plans,
        plans_by_id={int(x["id"]): x for x in plans},
        rules=rules,
    )
