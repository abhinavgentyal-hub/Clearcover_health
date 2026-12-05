"""Starlette ASGI application for ClearCover."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any
from urllib.request import urlopen

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from .data_loader import Catalog, load_catalog
from .engine import (
    audit_existing_policy,
    compare_plans,
    nearest_city_by_coords,
    recommend_cover,
    recommend_plans,
    simulate_claim,
)
from .parser import extract_text_from_pdf, parse_policy_text


def create_app(data_dir: Path | str | None = None, static_dir: Path | str | None = None) -> Starlette:
    """Construct and configure the ClearCover Starlette ASGI app."""
    catalog: Catalog = load_catalog(data_dir)
    root = Path(__file__).resolve().parent.parent
    sdir = Path(static_dir) if static_dir else (root / "static")

    async def index(_request: Request) -> FileResponse:
        return FileResponse(sdir / "index.html")

    async def health(_request: Request) -> JSONResponse:
        return JSONResponse({"status": "ok", "plans": len(catalog.plans), "insurers": len(catalog.insurers)})

    async def meta(_request: Request) -> JSONResponse:
        plans_summary = [
            {
                "id": p["id"],
                "insurer_id": p["insurer_id"],
                "insurer_name": catalog.insurers_by_id[p["insurer_id"]]["name"],
                "plan_name": p["plan_name"],
                "variant": p["variant"],
                "category": p["category"],
                "status": p["status"],
                "available_si": p["available_si"],
                "deductible_lakhs": p.get("deductible_lakhs", 0),
                "brochure_url": p.get("brochure_url"),
            }
            for p in catalog.plans
        ]
        return JSONResponse({
            "insurers": catalog.insurers,
            "cities": catalog.cities,
            "plans": plans_summary,
            "personas": catalog.rules["personas"],
            "factor_buckets": catalog.rules["factor_buckets"],
            "row_groups": catalog.rules["row_groups"],
            "cover_tables": catalog.rules["cover_tables"],
            "claim_scenarios": catalog.rules["claim_scenarios"],
            "csr_source": catalog.rules["csr_source"],
            "stats": {
                "insurers": len(catalog.insurers),
                "plans": len(catalog.plans),
                "factors": 22,
            },
        })

    async def plans_search(request: Request) -> JSONResponse:
        q = (request.query_params.get("q") or "").strip().lower()
        include_withdrawn = request.query_params.get("withdrawn") == "1"
        out = []
        for p in catalog.plans:
            if not include_withdrawn and p["status"] == "withdrawn":
                continue
            ins = catalog.insurers_by_id[p["insurer_id"]]
            hay = f"{ins['name']} {p['plan_name']} {p['variant']} {p['category']}".lower()
            if not q or all(tok in hay for tok in q.split()):
                out.append({
                    "id": p["id"],
                    "insurer_id": p["insurer_id"],
                    "insurer": ins["name"],
                    "plan_name": p["plan_name"],
                    "variant": p["variant"],
                    "category": p["category"],
                    "status": p["status"],
                })
        return JSONResponse(out[:25])

    async def api_cover_calc(request: Request) -> JSONResponse:
        body = await _read_json(request)
        res = recommend_cover(
            catalog,
            members=body.get("members") or [{"relation": "self", "age": 30}],
            city_name=body.get("city"),
            planning_child=bool(body.get("planning_child", False)),
            budget=body.get("budget"),
        )
        return JSONResponse(res)

    async def api_recommend(request: Request) -> JSONResponse:
        body = await _read_json(request)
        res = recommend_plans(
            catalog,
            members=body.get("members") or [{"relation": "self", "age": 30}],
            city_name=body.get("city"),
            si_lakhs=body.get("si_lakhs"),
            persona=body.get("persona") or "balanced",
            custom_weights=body.get("custom_weights"),
            budget=body.get("budget"),
            planning_child=bool(body.get("planning_child", False)),
            excluded_rows=body.get("excluded_rows"),
        )
        return JSONResponse(res)

    async def api_audit(request: Request) -> JSONResponse:
        body = await _read_json(request)
        try:
            plan_id = int(body["plan_id"])
            si_lakhs = float(body.get("si_lakhs", 10))
        except (KeyError, TypeError, ValueError):
            return JSONResponse({"error": "Valid plan_id and si_lakhs are required"}, status_code=400)
        try:
            res = audit_existing_policy(
                catalog,
                current_plan_id=plan_id,
                members=body.get("members") or [{"relation": "self", "age": 35}],
                city_name=body.get("city"),
                si_lakhs=si_lakhs,
                actual_premium=body.get("actual_premium"),
                tenure_years=int(body.get("tenure_years", 1)),
                persona=body.get("persona") or "balanced",
                excluded_rows=body.get("excluded_rows"),
            )
            return JSONResponse(res)
        except ValueError as exc:
            return JSONResponse({"error": str(exc)}, status_code=400)

    async def api_compare(request: Request) -> JSONResponse:
        body = await _read_json(request)
        try:
            plan_ids = [int(x) for x in body.get("plan_ids", [])]
            res = compare_plans(
                catalog,
                plan_ids=plan_ids,
                members=body.get("members") or [{"relation": "self", "age": 30}],
                city_name=body.get("city"),
                si_lakhs=float(body.get("si_lakhs", 10)),
                persona=body.get("persona") or "balanced",
                custom_weights=body.get("custom_weights"),
                excluded_rows=body.get("excluded_rows"),
            )
            return JSONResponse(res)
        except (ValueError, TypeError) as exc:
            return JSONResponse({"error": str(exc)}, status_code=400)

    async def api_simulate_claim(request: Request) -> JSONResponse:
        body = await _read_json(request)
        try:
            plan_ids = [int(x) for x in body.get("plan_ids", [])]
            si_lakhs = float(body.get("si_lakhs", 10))
            eldest_age = int(body.get("eldest_age", 35))
        except (ValueError, TypeError):
            return JSONResponse({"error": "Invalid numeric input"}, status_code=400)

        scenario = body.get("scenario")
        if not scenario:
            sid = body.get("scenario_id")
            scenario = next((s for s in catalog.rules["claim_scenarios"] if s["id"] == sid), catalog.rules["claim_scenarios"][0])

        results = []
        for pid in plan_ids:
            plan = catalog.plans_by_id.get(pid)
            if not plan:
                continue
            ins = catalog.insurers_by_id[plan["insurer_id"]]
            sim = simulate_claim(plan, si_lakhs, scenario, eldest_age=eldest_age)
            sim["plan_id"] = pid
            sim["insurer"] = ins["name"]
            sim["variant"] = plan["variant"]
            results.append(sim)

        return JSONResponse({"scenario": scenario, "results": results})

    async def api_geo_city(request: Request) -> JSONResponse:
        body = await _read_json(request)
        try:
            lat = float(body["lat"])
            lon = float(body["lon"])
        except (KeyError, TypeError, ValueError):
            return JSONResponse({"error": "lat and lon are required"}, status_code=400)
        city, km = nearest_city_by_coords(catalog, lat, lon)
        return JSONResponse({"city": city, "distance_km": km})

    async def api_pincode(request: Request) -> JSONResponse:
        pin = request.path_params["pin"]
        if not (pin.isdigit() and len(pin) == 6):
            return JSONResponse({"error": "Enter a valid 6-digit Indian pincode"}, status_code=400)
        try:
            with urlopen(f"https://api.postalpincode.in/pincode/{pin}", timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            po = data[0].get("PostOffice") if data and isinstance(data, list) else None
            if not po:
                return JSONResponse({"city": None, "district": None, "state": None})
            district = po[0].get("District", "")
            state = po[0].get("State", "")
            hit = next(
                (c["city"] for c in catalog.cities if c["city"].lower().startswith(district.lower()) or district.lower().startswith(c["city"].lower())),
                None,
            )
            return JSONResponse({"city": hit, "district": district, "state": state})
        except Exception:
            return JSONResponse({"city": None, "district": None, "state": None, "offline": True})

    async def api_parse_policy(request: Request) -> JSONResponse:
        ctype = request.headers.get("content-type", "")
        try:
            if "multipart/form-data" in ctype:
                form = await request.form()
                try:
                    upload = form.get("file")
                    if upload is None:
                        return JSONResponse({"error": "No file uploaded"}, status_code=400)
                    raw = await upload.read()
                    if len(raw) > 15 * 1024 * 1024:
                        return JSONResponse({"error": "File exceeds 15 MB limit"}, status_code=400)
                    filename = (getattr(upload, "filename", "") or "").lower()
                    if filename.endswith(".pdf") or raw[:4] == b"%PDF":
                        text = extract_text_from_pdf(raw)
                    else:
                        text = raw.decode("utf-8", errors="ignore")
                finally:
                    await form.close()
            else:
                body = await _read_json(request)
                text = body.get("text") or ""
            parsed = parse_policy_text(catalog, text)
            return JSONResponse(parsed)
        except ValueError as exc:
            return JSONResponse({"error": str(exc)}, status_code=400)
        except Exception as exc:
            return JSONResponse({"error": f"Could not read document: {exc}"}, status_code=400)

    async def api_export_plan(request: Request) -> JSONResponse:
        try:
            pid = int(request.path_params["plan_id"])
        except ValueError:
            return JSONResponse({"error": "Invalid plan_id"}, status_code=400)
        plan = catalog.plans_by_id.get(pid)
        if not plan:
            return JSONResponse({"error": "Plan not found"}, status_code=404)
        return JSONResponse({"insurer": catalog.insurers_by_id[plan["insurer_id"]], "plan": plan})

    routes: list[Any] = [
        Route("/", index),
        Route("/api/health", health),
        Route("/api/meta", meta),
        Route("/api/plans/search", plans_search),
        Route("/api/cover-calc", api_cover_calc, methods=["POST"]),
        Route("/api/recommend", api_recommend, methods=["POST"]),
        Route("/api/audit", api_audit, methods=["POST"]),
        Route("/api/compare", api_compare, methods=["POST"]),
        Route("/api/simulate-claim", api_simulate_claim, methods=["POST"]),
        Route("/api/geo-city", api_geo_city, methods=["POST"]),
        Route("/api/pincode/{pin}", api_pincode),
        Route("/api/parse-policy", api_parse_policy, methods=["POST"]),
        Route("/api/export/{plan_id}", api_export_plan),
    ]
    if sdir.exists():
        routes.append(Mount("/static", StaticFiles(directory=str(sdir)), name="static"))

    return Starlette(debug=False, routes=routes)


async def _read_json(request: Request) -> dict[str, Any]:
    try:
        data = await request.json()
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


app = create_app()
