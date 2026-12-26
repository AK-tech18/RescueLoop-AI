import time
from typing import Any, TypedDict
from langgraph.graph import END, StateGraph

from app.agents.groq_client import generate_plan_summary, run_supervisor_tool_call
from app.services.impact import compute_impact
from app.services.optimizer import solve_allocations
from app.services.routing import estimate_route


class RescueState(TypedDict, total=False):
    request: dict[str, Any]
    donor: dict[str, Any]
    ngos: list[dict[str, Any]]
    vehicles: list[dict[str, Any]]
    disruption: dict[str, Any] | None
    previous_allocations: list[dict[str, Any]]
    blocked: bool
    candidates: list[dict[str, Any]]
    routed_candidates: list[dict[str, Any]]
    active_vehicles: list[dict[str, Any]]
    allocations: list[dict[str, Any]]
    unallocated: int
    solver_status: str
    impact: dict[str, Any]
    before_after: dict[str, Any]
    summary: str
    mode: str
    llm_model: str | None
    logs: list[dict[str, Any]]


def _log(
    logs: list[dict[str, Any]],
    agent: str,
    tool: str,
    detail: str,
    status: str = "ok",
    execution_mode: str = "deterministic",
    duration_ms: float = 0.0,
    io_details: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    return logs + [
        {
            "agent": agent,
            "tool": tool,
            "detail": detail,
            "status": status,
            "execution_mode": execution_mode,
            "duration_ms": round(duration_ms, 2),
            "io_details": io_details or {},
        }
    ]


def supervisor_node(state: RescueState) -> dict[str, Any]:
    """1. Supervisor Agent: Groq tool-calling decision + deterministic fallback."""
    t0 = time.perf_counter()
    req = state["request"]
    disruption = state.get("disruption")
    context = {
        "meals": req["meals"],
        "minutes": req["minutes"],
        "verified": req["verified"],
        "excluded": req.get("excluded", []),
        "completed_total": sum(req.get("completed", {}).values()),
        "disruption": disruption.get("disruption_type") if disruption else None,
    }
    res = run_supervisor_tool_call(context)
    elapsed = (time.perf_counter() - t0) * 1000
    logs = state.get("logs", [])
    if res["llm_used"]:
        logs = _log(
            logs,
            agent="Supervisor Agent",
            tool="supervisor_tool_call",
            detail=f"Groq ({res['model']}) selected strategy '{res['strategy']}': {res.get('focus_note', '')}",
            status="ok",
            execution_mode="llm",
            duration_ms=elapsed,
            io_details={"input": context, "output": {"strategy": res["strategy"], "model": res["model"]}},
        )
        return {"mode": "Groq + LangGraph", "llm_model": res["model"], "logs": logs}

    logs = _log(
        logs,
        agent="Supervisor Agent",
        tool="supervisor_fallback",
        detail=f"Deterministic orchestration active ({res['error']})",
        status="fallback",
        execution_mode="deterministic",
        duration_ms=elapsed,
        io_details={"input": context, "output": {"fallback_reason": res["error"]}},
    )
    return {"mode": "Deterministic fallback", "llm_model": None, "logs": logs}


def food_safety_node(state: RescueState) -> dict[str, Any]:
    """2. Food Safety Agent: Deterministic validation & mandatory human verification."""
    t0 = time.perf_counter()
    req = state["request"]
    blocked = (not bool(req.get("verified"))) or int(req.get("minutes", 0)) <= 0
    elapsed = (time.perf_counter() - t0) * 1000
    logs = state.get("logs", [])
    io_info = {"input": {"verified": req.get("verified"), "minutes": req.get("minutes")}, "output": {"blocked": blocked}}
    if blocked:
        reason = (
            "Human verification required; dispatch blocked."
            if not req.get("verified")
            else "Declared food safety deadline expired (0 min); dispatch blocked."
        )
        logs = _log(logs, "Food Safety Agent", "safety_check", reason, status="blocked", execution_mode="deterministic", duration_ms=elapsed, io_details=io_info)
    else:
        logs = _log(
            logs,
            "Food Safety Agent",
            "safety_check",
            f"Human verification recorded; {req['minutes']} min deadline enforced (not AI certification).",
            status="ok",
            execution_mode="deterministic",
            duration_ms=elapsed,
            io_details=io_info,
        )
    return {"blocked": blocked, "logs": logs}


def ngo_matching_node(state: RescueState) -> dict[str, Any]:
    """3. NGO Demand Matching Agent: Filter by active status, exclusions, capacity, and urgency."""
    t0 = time.perf_counter()
    req = state["request"]
    excluded = set(req.get("excluded", []))
    completed = req.get("completed", {})
    overrides = req.get("capacity_overrides", {})

    candidates: list[dict[str, Any]] = []
    for ngo in state.get("ngos", []):
        if not ngo.get("active", True) or ngo["id"] in excluded:
            continue
        effective_cap = overrides.get(ngo["id"], ngo["capacity"])
        done = completed.get(ngo["id"], 0)
        if effective_cap > done:
            item = dict(ngo)
            item["capacity"] = effective_cap
            candidates.append(item)

    elapsed = (time.perf_counter() - t0) * 1000
    logs = _log(
        state.get("logs", []),
        "NGO Demand Matching Agent",
        "match_recipients",
        f"{len(candidates)} eligible NGOs matched after exclusions and capacity checks.",
        status="ok",
        execution_mode="deterministic",
        duration_ms=elapsed,
        io_details={"input": {"excluded": list(excluded), "overrides": overrides}, "output": {"matched_ids": [c["id"] for c in candidates]}},
    )
    return {"candidates": candidates, "logs": logs}


def logistics_node(state: RescueState) -> dict[str, Any]:
    """5. Logistics Agent: Evaluate vehicles, OSRM/fallback routes, and deadline feasibility."""
    t0 = time.perf_counter()
    req = state["request"]
    donor = state["donor"]
    delay = int(req.get("delay_minutes", 0))
    broken = set(req.get("broken_vehicles", []))

    active_vehicles = [
        v for v in state.get("vehicles", []) if v.get("status") != "broken_down" and v["id"] not in broken
    ]

    routed: list[dict[str, Any]] = []
    osrm_count = 0
    for ngo in state.get("candidates", []):
        route_info = estimate_route(
            origin_lat=donor["lat"],
            origin_lon=donor["lon"],
            dest_lat=ngo["lat"],
            dest_lon=ngo["lon"],
            fallback_km=float(ngo["km"]),
            speed_kmh=20.0,
            delay_minutes=delay,
        )
        if route_info["routing_source"] == "osrm":
            osrm_count += 1
        if route_info["eta_minutes"] <= int(req["minutes"]):
            enriched = dict(ngo)
            enriched["eta"] = route_info["eta_minutes"]
            enriched["distance_km"] = route_info["distance_km"]
            enriched["routing_source"] = route_info["routing_source"]
            enriched["route_geometry"] = route_info["route_geometry"]
            routed.append(enriched)

    elapsed = (time.perf_counter() - t0) * 1000
    route_mode = "osrm" if osrm_count > 0 else "deterministic"
    logs = _log(
        state.get("logs", []),
        "Logistics Agent",
        "evaluate_logistics",
        (
            f"{len(routed)}/{len(state.get('candidates', []))} NGOs reachable within {req['minutes']} min "
            f"({len(active_vehicles)} active vehicles; routing={route_mode})."
        ),
        status="ok" if active_vehicles else "warning",
        execution_mode=route_mode,
        duration_ms=elapsed,
        io_details={"input": {"delay_minutes": delay, "broken_vehicles": list(broken)}, "output": {"reachable_ids": [r["id"] for r in routed], "active_vehicles": [v["id"] for v in active_vehicles]}},
    )
    return {"routed_candidates": routed, "active_vehicles": active_vehicles, "logs": logs}


def allocation_node(state: RescueState) -> dict[str, Any]:
    """4. Allocation Agent: Constrained OR-Tools CP-SAT optimization."""
    t0 = time.perf_counter()
    req = state["request"]
    completed = req.get("completed", {})
    remaining = max(0, int(req["meals"]) - sum(completed.values()))

    solved = solve_allocations(
        candidates=state.get("routed_candidates", []),
        remaining_meals=remaining,
        completed=completed,
        vehicles=state.get("active_vehicles", []),
        urgent_ngo_id=req.get("urgent_ngo_id"),
        urgent_meals=int(req.get("urgent_meals", 0)),
    )

    elapsed = (time.perf_counter() - t0) * 1000
    alloc_total = sum(a["meals"] for a in solved["allocations"])
    logs = _log(
        state.get("logs", []),
        "Allocation Agent",
        "optimize_allocation",
        (
            f"OR-Tools ({solved['solver_status']}) allocated {alloc_total} remaining meals "
            f"across {len(solved['allocations'])} NGOs; {solved['unallocated']} unallocated."
        ),
        status="ok" if solved["unallocated"] == 0 else "warning",
        execution_mode="ortools",
        duration_ms=elapsed,
        io_details={"input": {"remaining_meals": remaining, "completed": completed}, "output": {"solver_status": solved["solver_status"], "allocated": {a["id"]: a["meals"] for a in solved["allocations"]}, "unallocated": solved["unallocated"]}},
    )
    return {
        "allocations": solved["allocations"],
        "unallocated": solved["unallocated"],
        "solver_status": solved["solver_status"],
        "logs": logs,
    }


def replanning_node(state: RescueState) -> dict[str, Any]:
    """6. Dynamic Replanning Agent: Compute Before vs After comparison when disruptions occur."""
    t0 = time.perf_counter()
    prev = state.get("previous_allocations", [])
    curr = state.get("allocations", [])
    disruption = state.get("disruption")

    prev_map = {a["id"]: a["meals"] for a in prev}
    curr_map = {a["id"]: a["meals"] for a in curr}
    all_ids = sorted(set(prev_map.keys()) | set(curr_map.keys()))

    deltas = []
    for ngo_id in all_ids:
        before_qty = prev_map.get(ngo_id, 0)
        after_qty = curr_map.get(ngo_id, 0)
        if before_qty != after_qty or disruption:
            deltas.append(
                {
                    "ngo_id": ngo_id,
                    "before_meals": before_qty,
                    "after_meals": after_qty,
                    "delta": after_qty - before_qty,
                }
            )

    before_after = {
        "has_disruption": bool(disruption),
        "disruption_type": disruption.get("disruption_type") if disruption else None,
        "before_total": sum(prev_map.values()),
        "after_total": sum(curr_map.values()),
        "deltas": deltas,
    }

    elapsed = (time.perf_counter() - t0) * 1000
    logs = state.get("logs", [])
    if disruption:
        logs = _log(
            logs,
            "Dynamic Replanning Agent",
            "replan_disruption",
            (
                f"Handled '{disruption['disruption_type']}': "
                f"replanned {before_after['after_total']} meals across {len(curr)} NGOs."
            ),
            status="ok",
            execution_mode="deterministic",
            duration_ms=elapsed,
            io_details={"input": {"disruption_type": disruption["disruption_type"], "target_id": disruption.get("target_id")}, "output": before_after},
        )
    return {"before_after": before_after, "logs": logs}


def impact_node(state: RescueState) -> dict[str, Any]:
    """7. Impact Analysis Agent: Compute impact metrics & generate Groq/fallback summary."""
    t0 = time.perf_counter()
    req = state["request"]
    allocations = state.get("allocations", [])
    delivered_total = sum(req.get("completed", {}).values())
    allocated_total = sum(a["meals"] for a in allocations)
    unallocated = state.get("unallocated", max(0, int(req["meals"]) - delivered_total - allocated_total))

    impact = compute_impact(
        total_meals=int(req["meals"]),
        allocated_meals=allocated_total,
        delivered_meals=delivered_total,
        unallocated_meals=unallocated,
    )
    impact_elapsed = (time.perf_counter() - t0) * 1000

    logs = _log(
        state.get("logs", []),
        "Impact Analysis Agent",
        "analyze_impact",
        (
            f"Diversion {impact['waste_diversion_pct']}% · "
            f"{impact['estimated_food_kg_rescued']} kg food · "
            f"{impact['estimated_co2e_kg_avoided']} kg CO2e avoided (estimated)."
        ),
        status="ok",
        execution_mode="deterministic",
        duration_ms=impact_elapsed,
        io_details={"input": {"total_meals": req["meals"], "allocated": allocated_total, "delivered": delivered_total}, "output": impact},
    )

    if state.get("blocked"):
        fallback = "Dispatch blocked pending human safety verification or valid expiry window."
    else:
        fallback = (
            f"Plan allocates {allocated_total} meals across {len(allocations)} NGOs "
            f"({delivered_total} already delivered); {unallocated} meals remain unallocated."
        )

    summary_res = generate_plan_summary(
        payload={
            "blocked": state.get("blocked", False),
            "allocated_meals": allocated_total,
            "delivered_meals": delivered_total,
            "unallocated": unallocated,
            "allocations": [{"id": a["id"], "meals": a["meals"], "eta": a["eta"]} for a in allocations],
            "impact": impact,
        },
        fallback_summary=fallback,
    )

    mode = state.get("mode", "Deterministic fallback")
    llm_model = state.get("llm_model")
    if summary_res["llm_used"]:
        mode = "Groq + LangGraph"
        llm_model = summary_res["model"]
        logs = _log(
            logs,
            "Supervisor Agent",
            "groq_summary",
            f"Summary generated by {summary_res['model']}.",
            status="ok",
            execution_mode="llm",
        )
    else:
        logs = _log(
            logs,
            "Supervisor Agent",
            "summary_fallback",
            f"Deterministic summary used ({summary_res['error']}).",
            status="fallback",
            execution_mode="deterministic",
        )

    return {
        "impact": impact,
        "summary": summary_res["summary"],
        "mode": mode,
        "llm_model": llm_model,
        "logs": logs,
    }


def build_rescue_graph():
    graph = StateGraph(RescueState)
    graph.add_node("supervisor", supervisor_node)
    graph.add_node("food_safety", food_safety_node)
    graph.add_node("ngo_matching", ngo_matching_node)
    graph.add_node("logistics", logistics_node)
    graph.add_node("allocation", allocation_node)
    graph.add_node("replanning", replanning_node)
    graph.add_node("impact", impact_node)

    graph.set_entry_point("supervisor")
    graph.add_edge("supervisor", "food_safety")
    graph.add_conditional_edges(
        "food_safety",
        lambda s: "impact" if s.get("blocked") else "ngo_matching",
        {"impact": "impact", "ngo_matching": "ngo_matching"},
    )
    graph.add_edge("ngo_matching", "logistics")
    graph.add_edge("logistics", "allocation")
    graph.add_edge("allocation", "replanning")
    graph.add_edge("replanning", "impact")
    graph.add_edge("impact", END)
    return graph.compile()


rescue_graph = build_rescue_graph()
