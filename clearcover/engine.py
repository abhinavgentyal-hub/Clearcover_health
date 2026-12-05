"""Transparent scoring, premium estimation, policy audit, and claim simulation engine."""

from __future__ import annotations

import math
from typing import Any

from .data_loader import Catalog

PERSONA_KEYS = ("balanced", "hospital_shield", "young_family", "senior_parents", "value_budget")


def _nearest_ladder(ladder: list[float], raw: float) -> float:
    return min(ladder, key=lambda x: abs(math.log(max(x, 0.1) / max(raw, 0.1))))


def _nearest_plan_si(plan: dict[str, Any], target_si: float) -> float:
    avail = plan.get("available_si") or [5, 10, 15, 20, 25, 50, 100]
    return min(avail, key=lambda x: (abs(x - target_si), -x))


def resolve_city(catalog: Catalog, city_name: str | None) -> dict[str, Any]:
    """Resolve a city name to tier and pricing zone, falling back to Tier 2 / Zone 3."""
    if city_name:
        hit = catalog.cities_by_name.get(city_name.strip().lower())
        if hit:
            return hit
    return {
        "city": city_name or "Other city",
        "state": "",
        "tier": "tier_2",
        "zone": "zone_3",
        "lat": None,
        "lon": None,
    }


def nearest_city_by_coords(catalog: Catalog, lat: float, lon: float) -> tuple[dict[str, Any], float]:
    """Return nearest catalog city and approximate distance in km."""
    best = catalog.cities[0]
    best_km = 1e9
    cos_lat = math.cos(math.radians(lat))
    for c in catalog.cities:
        if c.get("lat") is None or c.get("lon") is None:
            continue
        km = math.hypot(c["lat"] - lat, (c["lon"] - lon) * cos_lat) * 111.0
        if km < best_km:
            best_km = km
            best = c
    return best, round(best_km, 1)


def _member_stats(members: list[dict[str, Any]]) -> dict[str, Any]:
    if not members:
        members = [{"relation": "self", "age": 30}]
    ages = [max(0, min(99, int(m.get("age", 30)))) for m in members]
    adults = sum(1 for m in members if m.get("relation") != "child")
    children = sum(1 for m in members if m.get("relation") == "child")
    return {
        "count": len(members),
        "adults": max(1, adults),
        "children": children,
        "eldest": max(ages),
        "has_senior": any(a >= 60 for a in ages),
    }


def estimate_premium(
    catalog: Catalog,
    plan: dict[str, Any],
    members: list[dict[str, Any]],
    city_name: str | None,
    si_lakhs: float,
) -> dict[str, Any]:
    """Compute an itemized, transparent annual premium estimate in INR."""
    city = resolve_city(catalog, city_name)
    stats = _member_stats(members)
    rm = plan["rate_model"]
    used_si = _nearest_plan_si(plan, si_lakhs)

    base = float(rm["base_10l_age30_z2"])
    eldest = stats["eldest"]
    age_diff = eldest - 30
    age_factor = math.exp(float(rm["age_slope"]) * age_diff)
    # Clamp extreme youth discount for children/young adults
    age_factor = max(0.72, round(age_factor, 4))

    zone = city["zone"]
    zone_factor = float(rm["zone_mult"].get(zone, 1.0))

    extra_adults = max(0, stats["adults"] - 1)
    family_factor = 1.0 + extra_adults * float(rm["floater_per_adult"]) + stats["children"] * float(rm["floater_per_child"])

    si_factor = (used_si / 10.0) ** float(rm["si_power"])
    annual = round(base * age_factor * zone_factor * family_factor * si_factor)

    return {
        "annual_inr": annual,
        "monthly_equiv_inr": round(annual / 12.0),
        "si_priced_lakhs": used_si,
        "estimate_kind": "rate_card_model",
        "rate_source": plan.get("rate_source", "Published rate-card model"),
        "breakdown": {
            "base_10l_age30_zone2": base,
            "eldest_age": eldest,
            "age_factor": round(age_factor, 3),
            "city": city["city"],
            "zone": zone,
            "zone_factor": round(zone_factor, 3),
            "adults": stats["adults"],
            "children": stats["children"],
            "family_factor": round(family_factor, 3),
            "si_factor": round(si_factor, 3),
            "gst_pct": 0,
        },
    }


def recommend_cover(
    catalog: Catalog,
    members: list[dict[str, Any]],
    city_name: str | None,
    planning_child: bool = False,
    budget: int | None = None,
) -> dict[str, Any]:
    """Recommend ideal sum insured with transparent step-by-step math and budget rungs."""
    ct = catalog.rules["cover_tables"]
    city = resolve_city(catalog, city_name)
    stats = _member_stats(members)

    base = float(ct["base"].get(city["tier"], 10))
    fam_mult = (
        float(ct["family"]["3_plus"])
        if stats["count"] >= 3
        else float(ct["family"]["2"])
        if stats["count"] == 2
        else float(ct["family"]["1"])
    )
    age_mult = 1.0
    for rule in ct["age"]:
        if stats["eldest"] >= rule["from"]:
            age_mult *= float(rule["multiplier"])

    raw = base * fam_mult * age_mult
    si = _nearest_ladder(ct["ladder"], raw)
    if planning_child and si < 15:
        si = 15

    # Compute typical median yearly cost across active comprehensive plans at each ladder rung
    comp_plans = [p for p in catalog.plans if p["status"] == "active" and p["category"] == "comprehensive"]
    rungs = []
    for rung in ct["ladder"]:
        prices = sorted(estimate_premium(catalog, p, members, city_name, rung)["annual_inr"] for p in comp_plans)
        median_price = prices[len(prices) // 2] if prices else 0
        rungs.append({"si": rung, "median_inr": median_price})

    buys = None
    if budget:
        fitting = [r["si"] for r in rungs if r["median_inr"] <= budget]
        buys = fitting[-1] if fitting else None

    return {
        "recommended_si": si,
        "explain": {
            "city": city["city"],
            "tier": city["tier"],
            "base": base,
            "people": stats["count"],
            "family_mult": round(fam_mult, 2),
            "eldest": stats["eldest"],
            "age_mult": round(age_mult, 2),
            "raw": round(raw, 2),
            "si": si,
            "planning_child_adjusted": bool(planning_child and _nearest_ladder(ct["ladder"], raw) < 15),
        },
        "affordability": {"rungs": rungs, "budget": budget, "buys_si": buys},
    }


def _red_flags_and_highlights(plan: dict[str, Any], insurer: dict[str, Any], stats: dict[str, Any]) -> tuple[list[dict[str, str]], list[str]]:
    rules = plan["rules"]
    flags: list[dict[str, str]] = []
    highlights: list[str] = []

    if plan.get("status") == "withdrawn":
        flags.append({"severity": "warn", "text": "Withdrawn plan (existing renewals only; check newer variants)"})
    if rules.get("proportionate_deduction"):
        flags.append({"severity": "high", "text": "Room rent cap triggers proportionate deduction on the whole bill"})
    else:
        highlights.append("No room-rent proportionate deduction")

    eff_copay = rules.get("senior_copay_pct", 0) if stats["has_senior"] else rules.get("copay_pct", 0)
    if eff_copay > 0:
        flags.append({"severity": "high", "text": f"{eff_copay}% mandatory co-pay comes out of your pocket on every claim"})
    else:
        highlights.append("0% co-pay")

    ped_m = rules.get("ped_waiting_months", 36)
    if ped_m >= 48:
        flags.append({"severity": "warn", "text": f"Long {ped_m}-month pre-existing disease waiting period"})
    elif ped_m <= 24:
        highlights.append(f"Shorter {ped_m}-month PED waiting period")

    if rules.get("restoration_type") == "unlimited":
        highlights.append("Unlimited sum insured restoration")
    elif rules.get("restoration_type") == "none" and plan.get("category") != "super_topup":
        flags.append({"severity": "warn", "text": "No automatic sum insured restoration"})

    if rules.get("consumables_covered"):
        highlights.append("Non-payable consumables covered")
    if rules.get("cataract_cap"):
        flags.append({"severity": "warn", "text": f"Disease sub-limit (e.g., cataract capped at ₹{rules['cataract_cap']:,})"})
    if insurer.get("csr", 0) >= 97.0:
        highlights.append(f"{insurer['csr']}% claim settlement ratio")

    return flags, highlights[:3]


def score_plan(
    catalog: Catalog,
    plan: dict[str, Any],
    members: list[dict[str, Any]],
    city_name: str | None,
    si_lakhs: float,
    persona: str = "balanced",
    custom_weights: dict[str, float] | None = None,
    excluded_rows: list[str] | None = None,
    actual_premium: int | None = None,
) -> dict[str, Any]:
    """Score a plan transparently across 22 weighted factors and compute dynamic rows."""
    insurer = catalog.insurers_by_id[plan["insurer_id"]]
    stats = _member_stats(members)
    est = estimate_premium(catalog, plan, members, city_name, si_lakhs)
    used_premium = int(actual_premium) if actual_premium and actual_premium >= 500 else est["annual_inr"]

    # Dynamic factor scores:
    # 1) Value / Expected Premium relative to typical benchmark for that cover & eldest age
    benchmark_base = 12000 * math.exp(0.035 * (stats["eldest"] - 30)) * (est["si_priced_lakhs"] / 10.0) ** 0.41
    if plan["category"] == "super_topup":
        benchmark_base *= 0.28
    price_ratio = used_premium / max(1000.0, benchmark_base * (1 + 0.55 * (stats["adults"] - 1) + 0.23 * stats["children"]))
    price_score = max(0.15, min(1.0, 1.25 - 0.35 * price_ratio))

    # 2) Cashless Hospital Network
    net = insurer.get("network_hospitals", 8000)
    net_score = max(0.3, min(1.0, (net - 4000) / 12000))

    # 3) Claim Settlement Ratio
    csr = insurer.get("csr", 90.0)
    csr_score = max(0.3, min(1.0, (csr - 85.0) / 15.0))

    rows: dict[str, dict[str, Any]] = {k: dict(v) for k, v in plan["factors"].items()}
    rows["Estimated Annual Premium"] = {
        "score": round(price_score, 3),
        "text": f"₹{used_premium:,}/yr",
        "estimate": "actual" if actual_premium else "modelled",
    }
    rows["Cashless Hospital Network"] = {
        "score": round(net_score, 3),
        "text": f"{net:,}+ hospitals across India",
    }
    rows["Claim Settlement Ratio"] = {
        "score": round(csr_score, 3),
        "text": f"{csr:.1f}% ({'health-only' if insurer['csr_scope'] == 'health_only' else 'all-lines IRDAI*'})",
    }

    personas = catalog.rules["personas"]
    base_weights = dict(personas.get(persona, personas["balanced"])["weights"])
    if custom_weights:
        for k, v in custom_weights.items():
            if k in base_weights:
                base_weights[k] = max(0.0, min(2.5, float(v)))

    buckets = catalog.rules["factor_buckets"]
    excluded_set = set(excluded_rows or [])

    weighted_sum = 0.0
    total_weight = 0.0
    bucket_totals: dict[str, list[float]] = {b: [0.0, 0.0] for b in base_weights}

    for row_name, cell in rows.items():
        if row_name == "Plan Type" or row_name in excluded_set:
            continue
        bucket = buckets.get(row_name, "hospital_shield")
        w = base_weights.get(bucket, 1.0)
        sc = float(cell.get("score", 0.5))
        weighted_sum += sc * w
        total_weight += w
        bucket_totals[bucket][0] += sc
        bucket_totals[bucket][1] += 1.0

    score_0_1 = (weighted_sum / total_weight) if total_weight > 0 else 0.5
    score_100 = int(round(score_0_1 * 100))

    bucket_breakdown = {
        b: round((vals[0] / vals[1]) * 100) if vals[1] > 0 else None
        for b, vals in bucket_totals.items()
    }
    flags, highlights = _red_flags_and_highlights(plan, insurer, stats)

    return {
        "plan_id": plan["id"],
        "insurer_id": insurer["id"],
        "insurer": insurer["name"],
        "insurer_type": insurer["type"],
        "plan_name": plan["plan_name"],
        "variant": plan["variant"],
        "category": plan["category"],
        "status": plan["status"],
        "si_lakhs": est["si_priced_lakhs"],
        "deductible_lakhs": plan.get("deductible_lakhs", 0),
        "premium_inr": used_premium,
        "premium_estimate": est,
        "score_100": score_100,
        "bucket_scores": bucket_breakdown,
        "red_flags": flags,
        "highlights": highlights,
        "rows": rows,
        "rules": plan["rules"],
        "brochure_url": plan.get("brochure_url") or insurer["official_url"],
    }


def simulate_claim(
    plan: dict[str, Any],
    si_lakhs: float,
    scenario: dict[str, Any],
    eldest_age: int = 35,
) -> dict[str, Any]:
    """Simulate a realistic hospital claim to show insurer payout vs. out-of-pocket cost."""
    rules = plan["rules"]
    bill = float(scenario["total_bill"])
    si_inr = float(_nearest_plan_si(plan, si_lakhs)) * 100_000.0
    deductible_inr = float(plan.get("deductible_lakhs", 0)) * 100_000.0
    reasons: list[str] = []

    # Check if this is a second claim after base SI exhaustion
    available_si = si_inr
    if scenario.get("is_second_claim_same_year"):
        rest = rules.get("restoration_type", "none")
        if rest == "none":
            available_si = 0.0
            reasons.append("Base Sum Insured was exhausted on an earlier claim and this plan has no restoration.")
        else:
            reasons.append("Automatic sum insured restoration covers a second hospitalisation in the same year.")

    admissible = bill

    # 1. Maternity check
    if scenario.get("category") == "maternity":
        if not rules.get("maternity_covered"):
            return {
                "scenario_id": scenario["id"],
                "total_bill_inr": round(bill),
                "insurer_pays_inr": 0,
                "you_pay_inr": round(bill),
                "coverage_pct": 0,
                "deductions": [{"label": "Maternity not covered", "amount_inr": round(bill)}],
                "notes": ["This plan does not cover maternity expenses in its base terms."],
            }
        mat_cap = float(rules.get("maternity_limit", 50000))
        if admissible > mat_cap:
            cut = admissible - mat_cap
            admissible = mat_cap
            reasons.append(f"Maternity sub-limit caps payout at ₹{int(mat_cap):,} (assuming waiting period is completed).")
            deductions = [{"label": "Maternity sub-limit cap", "amount_inr": round(cut)}]
        else:
            deductions = []
    else:
        deductions = []

    # 2. Cataract / disease sub-limit
    if scenario.get("category") == "cataract" and rules.get("cataract_cap"):
        cap = float(rules["cataract_cap"]) * 2  # both eyes
        if admissible > cap:
            cut = admissible - cap
            admissible = cap
            deductions.append({"label": "Cataract disease sub-limit", "amount_inr": round(cut)})
            reasons.append(f"Cataract sub-limit caps reimbursement at ₹{int(rules['cataract_cap']):,} per eye.")

    # 3. Room rent cap & proportionate deduction
    room_per_day = float(scenario.get("room_rent_per_day", 0))
    days = int(scenario.get("days", 0))
    if room_per_day > 0 and days > 0 and rules.get("proportionate_deduction"):
        pct = float(rules.get("room_rent_pct_si") or 1.0)
        allowed_room = si_inr * (pct / 100.0)
        if plan["category"] == "arogya_sanjeevani":
            allowed_room = min(allowed_room, 5000.0)
        if room_per_day > allowed_room:
            ratio = allowed_room / room_per_day
            room_diff = (room_per_day - allowed_room) * days
            linked = float(scenario.get("room_linked_charges", 0))
            prop_cut = linked * (1.0 - ratio)
            total_room_cut = min(admissible, room_diff + prop_cut)
            admissible -= total_room_cut
            deductions.append({
                "label": f"Room rent cap (₹{int(allowed_room):,}/day limit vs ₹{int(room_per_day):,}/day) + proportionate deduction",
                "amount_inr": round(total_room_cut),
            })
            reasons.append(
                f"Room rent exceeded the ₹{int(allowed_room):,}/day cap, triggering proportionate deduction across doctor, OT, and diagnostic charges."
            )

    # 4. Non-payable consumables
    cons = float(scenario.get("consumables_bill", 0))
    if cons > 0 and not rules.get("consumables_covered") and admissible > 0:
        cons_cut = min(admissible, cons)
        admissible -= cons_cut
        deductions.append({"label": "Non-payable consumables (gloves, PPE, kits)", "amount_inr": round(cons_cut)})
        reasons.append("Base policy excludes non-medical consumables unless a consumables rider is added.")

    # 5. Modern treatment sub-limit
    if scenario.get("category") == "modern_icu" and not rules.get("modern_treatment_full") and admissible > 0:
        cap = si_inr * 0.5
        if admissible > cap:
            mod_cut = admissible - cap
            admissible = cap
            deductions.append({"label": "Modern / robotic treatment 50% SI sub-limit", "amount_inr": round(mod_cut)})
            reasons.append("Plan caps modern/robotic procedures at 50% of Sum Insured.")

    # 6. Deductible (for super top-ups)
    if deductible_inr > 0 and admissible > 0:
        ded_cut = min(admissible, deductible_inr)
        admissible -= ded_cut
        deductions.append({"label": f"Annual aggregate deductible (₹{int(deductible_inr):,})", "amount_inr": round(ded_cut)})

    # 7. Sum Insured ceiling
    if admissible > available_si:
        si_cut = admissible - available_si
        admissible = available_si
        deductions.append({"label": "Exceeds available Sum Insured", "amount_inr": round(si_cut)})

    # 8. Co-pay
    copay_pct = float(rules.get("senior_copay_pct", 0) if eldest_age >= 60 else rules.get("copay_pct", 0))
    if copay_pct > 0 and admissible > 0:
        copay_cut = admissible * (copay_pct / 100.0)
        admissible -= copay_cut
        deductions.append({"label": f"Mandatory {int(copay_pct)}% co-pay", "amount_inr": round(copay_cut)})
        reasons.append(f"You bear {int(copay_pct)}% of the admissible claim due to the policy co-pay clause.")

    insurer_pays = max(0, round(admissible))
    you_pay = max(0, round(bill - insurer_pays))
    pct = round((insurer_pays / bill) * 100) if bill > 0 else 0

    if not reasons:
        reasons.append("Full eligible hospital bill covered with zero room-rent cut, zero co-pay, and consumables included.")

    return {
        "scenario_id": scenario["id"],
        "total_bill_inr": round(bill),
        "insurer_pays_inr": insurer_pays,
        "you_pay_inr": you_pay,
        "coverage_pct": pct,
        "deductions": deductions,
        "notes": reasons,
    }


def recommend_plans(
    catalog: Catalog,
    members: list[dict[str, Any]],
    city_name: str | None,
    si_lakhs: float | None = None,
    persona: str = "balanced",
    custom_weights: dict[str, float] | None = None,
    budget: int | None = None,
    planning_child: bool = False,
    excluded_rows: list[str] | None = None,
) -> dict[str, Any]:
    """Rank active plans transparently for a user's family, city, cover, and priorities."""
    cover_rec = recommend_cover(catalog, members, city_name, planning_child=planning_child, budget=budget)
    used_si = float(si_lakhs or cover_rec["recommended_si"])
    stats = _member_stats(members)

    # Auto-pick sensible persona if user left default and fits senior / maternity
    effective_persona = persona
    if persona == "balanced":
        if planning_child:
            effective_persona = "young_family"
        elif stats["has_senior"]:
            effective_persona = "senior_parents"

    candidates = [p for p in catalog.plans if p["status"] == "active" and p["category"] != "super_topup"]
    scored = [
        score_plan(
            catalog,
            p,
            members,
            city_name,
            used_si,
            persona=effective_persona,
            custom_weights=custom_weights,
            excluded_rows=excluded_rows,
        )
        for p in candidates
    ]

    # Add primary hospital claim preview (cardiac private room) for quick comparison
    primary_scenario = catalog.rules["claim_scenarios"][0]
    plan_by_id = catalog.plans_by_id
    for item in scored:
        item["claim_preview"] = simulate_claim(plan_by_id[item["plan_id"]], used_si, primary_scenario, stats["eldest"])
        item["over_budget"] = bool(budget and item["premium_inr"] > budget)

    scored.sort(key=lambda x: (-x["score_100"], x["premium_inr"]))

    # Also find best super top-up option if budget is tight or cover >= 15L
    topups = [p for p in catalog.plans if p["status"] == "active" and p["category"] == "super_topup"]
    scored_topups = [score_plan(catalog, t, members, city_name, 25, persona=effective_persona) for t in topups]
    scored_topups.sort(key=lambda x: (-x["score_100"], x["premium_inr"]))

    return {
        "input": {"members": members, "city": resolve_city(catalog, city_name)["city"], "si_used": used_si, "budget": budget, "planning_child": planning_child},
        "persona": effective_persona,
        "persona_info": catalog.rules["personas"].get(effective_persona, catalog.rules["personas"]["balanced"]),
        "cover_recommendation": cover_rec,
        "plans": scored,
        "top_picks": scored[:3],
        "super_topup_tip": scored_topups[0] if scored_topups else None,
        "row_groups": catalog.rules["row_groups"],
        "csr_source": catalog.rules["csr_source"],
    }


def audit_existing_policy(
    catalog: Catalog,
    current_plan_id: int,
    members: list[dict[str, Any]],
    city_name: str | None,
    si_lakhs: float,
    actual_premium: int | None = None,
    tenure_years: int = 1,
    persona: str = "balanced",
    excluded_rows: list[str] | None = None,
) -> dict[str, Any]:
    """Audit an existing policy, check IRDAI portability/top-up options, and recommend better alternatives."""
    if current_plan_id not in catalog.plans_by_id:
        raise ValueError(f"Unknown plan_id: {current_plan_id}")
    curr_plan = catalog.plans_by_id[current_plan_id]
    stats = _member_stats(members)
    cover_rec = recommend_cover(catalog, members, city_name)

    current_scored = score_plan(
        catalog,
        curr_plan,
        members,
        city_name,
        si_lakhs,
        persona=persona,
        excluded_rows=excluded_rows,
        actual_premium=actual_premium,
    )
    primary_scenario = catalog.rules["claim_scenarios"][0]
    current_scored["claim_preview"] = simulate_claim(curr_plan, si_lakhs, primary_scenario, stats["eldest"])

    # Alternatives: active non-topup plans excluding current plan
    alts = [p for p in catalog.plans if p["status"] == "active" and p["category"] != "super_topup" and p["id"] != current_plan_id]
    alt_scored = [
        score_plan(catalog, p, members, city_name, si_lakhs, persona=persona, excluded_rows=excluded_rows)
        for p in alts
    ]
    for a in alt_scored:
        a["claim_preview"] = simulate_claim(catalog.plans_by_id[a["plan_id"]], si_lakhs, primary_scenario, stats["eldest"])
    alt_scored.sort(key=lambda x: (-x["score_100"], x["premium_inr"]))
    top3 = alt_scored[:3]

    # Super top-up combo calculation (keep current base + add 25L Super Top-Up)
    topup_plan = next((p for p in catalog.plans if p["category"] == "super_topup" and p["status"] == "active"), None)
    topup_combo = None
    if topup_plan:
        tu = score_plan(catalog, topup_plan, members, city_name, 25, persona=persona)
        topup_combo = {
            "topup": tu,
            "deductible_lakhs": topup_plan.get("deductible_lakhs", 5),
            "combined_cover_lakhs": si_lakhs + tu["si_lakhs"],
            "combined_premium_inr": current_scored["premium_inr"] + tu["premium_inr"],
        }

    # Verdict logic: transparent and customer-first
    best_alt = top3[0] if top3 else None
    has_severe_flaw = any(f["severity"] == "high" for f in current_scored["red_flags"]) or curr_plan["status"] == "withdrawn"
    score_gap = (best_alt["score_100"] - current_scored["score_100"]) if best_alt else 0

    if has_severe_flaw or score_gap >= 10:
        verdict = "Consider Porting"
        verdict_tone = "change"
    elif si_lakhs < cover_rec["recommended_si"] and topup_combo:
        verdict = "Keep + Add Super Top-Up"
        verdict_tone = "topup"
    else:
        verdict = "Keep Current Plan"
        verdict_tone = "continue"

    # Build 3 concrete reasons
    reasons: list[dict[str, str]] = []
    if current_scored["red_flags"]:
        max_flags = 1 if (tenure_years >= 1 and best_alt and score_gap > 0) else 2
        for fl in current_scored["red_flags"][:max_flags]:
            reasons.append({"title": "Hidden Claim Risk", "detail": fl["text"]})
    if best_alt and score_gap > 0:
        diff_inr = best_alt["premium_inr"] - current_scored["premium_inr"]
        price_phrase = f"₹{abs(diff_inr):,}/yr {'less' if diff_inr < 0 else 'more'}"
        reasons.append({
            "title": f"Better Market Alternative (+{score_gap} pts)",
            "detail": f"{best_alt['insurer']} {best_alt['variant']} scores {best_alt['score_100']}/100 (vs your {current_scored['score_100']}/100) for {price_phrase}.",
        })
    if tenure_years >= 1:
        ped_m = curr_plan["rules"].get("ped_waiting_months", 36)
        served_m = tenure_years * 12
        remaining = max(0, ped_m - served_m)
        reasons.append({
            "title": "IRDAI Portability Credit",
            "detail": f"Your {tenure_years}-year tenure gives you {served_m} months of waiting-period credit when porting under IRDAI rules ({remaining} months left on a {ped_m}-month PED wait for existing cover).",
        })
    while len(reasons) < 3 and current_scored["highlights"]:
        hl = current_scored["highlights"].pop(0)
        reasons.append({"title": "What Works Well", "detail": hl})

    return {
        "verdict": verdict,
        "verdict_tone": verdict_tone,
        "reasons": reasons[:3],
        "current": current_scored,
        "alternatives": top3,
        "all_alternatives": alt_scored,
        "topup_combo": topup_combo,
        "cover_recommendation": cover_rec,
        "row_groups": catalog.rules["row_groups"],
        "csr_source": catalog.rules["csr_source"],
        "scenarios": catalog.rules["claim_scenarios"],
    }


def compare_plans(
    catalog: Catalog,
    plan_ids: list[int],
    members: list[dict[str, Any]],
    city_name: str | None,
    si_lakhs: float,
    persona: str = "balanced",
    custom_weights: dict[str, float] | None = None,
    excluded_rows: list[str] | None = None,
) -> dict[str, Any]:
    """Compare 2-4 plans side-by-side with difference detection and full claim simulations."""
    if len(plan_ids) < 2:
        raise ValueError("Pick at least 2 plans to compare")
    stats = _member_stats(members)
    compared = []
    for pid in plan_ids[:4]:
        if pid not in catalog.plans_by_id:
            raise ValueError(f"Unknown plan_id: {pid}")
        plan = catalog.plans_by_id[pid]
        scored = score_plan(
            catalog,
            plan,
            members,
            city_name,
            si_lakhs,
            persona=persona,
            custom_weights=custom_weights,
            excluded_rows=excluded_rows,
        )
        scored["simulations"] = {
            sc["id"]: simulate_claim(plan, si_lakhs, sc, stats["eldest"])
            for sc in catalog.rules["claim_scenarios"]
        }
        compared.append(scored)

    # Identify rows where texts/scores actually differ across plans
    all_row_names = [r for g in catalog.rules["row_groups"] for r in g["rows"]]
    diff_rows = []
    for rname in all_row_names:
        texts = {c["rows"].get(rname, {}).get("text", "") for c in compared}
        if len(texts) > 1:
            diff_rows.append(rname)

    leader = max(compared, key=lambda c: c["score_100"])
    return {
        "plans": compared,
        "leader_plan_id": leader["plan_id"],
        "diff_rows": diff_rows,
        "scenarios": catalog.rules["claim_scenarios"],
        "row_groups": catalog.rules["row_groups"],
        "csr_source": catalog.rules["csr_source"],
    }
