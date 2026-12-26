import uuid
from typing import Any
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.agents.graph import rescue_graph
from app.models import (
    AgentLog,
    Allocation,
    Delivery,
    DisruptionEvent,
    Donation,
    Donor,
    NGO,
    RescuePlan,
    Vehicle,
)
from app.schemas import DeliveryConfirmRequest, DisruptionRequest, PlanRequest
from app.seed import seed_demo_data


def _load_context(db: Session, donation_id: str | None) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    seed_demo_data(db)

    donor_obj = None
    if donation_id:
        donation_obj = db.query(Donation).filter(Donation.id == donation_id).first()
        if donation_obj:
            donor_obj = db.query(Donor).filter(Donor.id == donation_obj.donor_id).first()
    if donor_obj is None:
        donor_obj = db.query(Donor).first()

    donor_dict = {
        "id": donor_obj.id,
        "name": donor_obj.name,
        "lat": donor_obj.lat,
        "lon": donor_obj.lon,
    }

    ngos = [
        {
            "id": n.id,
            "name": n.name,
            "capacity": n.capacity,
            "current_load": n.current_load,
            "km": n.km,
            "lat": n.lat,
            "lon": n.lon,
            "priority_score": n.priority_score,
            "dietary_tags": n.dietary_tags or [],
            "active": n.active,
        }
        for n in db.query(NGO).order_by(NGO.id).all()
    ]

    vehicles = [
        {
            "id": v.id,
            "name": v.name,
            "capacity_meals": v.capacity_meals,
            "status": v.status,
            "speed_kmh": v.speed_kmh,
            "lat": v.lat,
            "lon": v.lon,
        }
        for v in db.query(Vehicle).order_by(Vehicle.id).all()
    ]
    return donor_dict, ngos, vehicles


def execute_rescue_plan(
    db: Session,
    req: PlanRequest,
    disruption: dict[str, Any] | None = None,
) -> dict[str, Any]:
    donor_dict, ngos, vehicles = _load_context(db, req.donation_id)

    caps = {n["id"]: req.capacity_overrides.get(n["id"], n["capacity"]) for n in ngos}
    if any(k not in caps or v < 0 or v > caps[k] for k, v in req.completed.items()) or sum(req.completed.values()) > req.meals:
        raise HTTPException(status_code=400, detail="Invalid completed allocations")

    previous_allocations: list[dict[str, Any]] = []
    version = 1
    if req.previous_plan_id:
        prev_plan = db.query(RescuePlan).filter(RescuePlan.id == req.previous_plan_id).first()
        if prev_plan:
            version = prev_plan.version + 1
            prev_plan.status = "superseded"
            ngo_names = {n["id"]: n["name"] for n in ngos}
            previous_allocations = [
                {
                    "id": a.ngo_id,
                    "name": ngo_names.get(a.ngo_id, a.ngo_id),
                    "meals": a.meals_allocated,
                    "eta": a.eta_minutes,
                }
                for a in prev_plan.allocations
            ]

    state_input = {
        "request": req.model_dump(),
        "donor": donor_dict,
        "ngos": ngos,
        "vehicles": vehicles,
        "disruption": disruption,
        "previous_allocations": previous_allocations,
        "logs": [],
        "allocations": [],
        "unallocated": max(0, req.meals - sum(req.completed.values())),
    }

    result = rescue_graph.invoke(state_input)

    plan_id = f"PLAN-{uuid.uuid4().hex[:8].upper()}"
    allocations = result.get("allocations", [])
    allocated_meals = sum(a["meals"] for a in allocations)
    status = "blocked" if result.get("blocked") else "active"

    plan_row = RescuePlan(
        id=plan_id,
        donation_id=req.donation_id,
        version=version,
        status=status,
        total_meals=req.meals,
        allocated_meals=allocated_meals,
        unallocated_meals=result.get("unallocated", 0),
        mode=result.get("mode", "Deterministic fallback"),
        summary=result.get("summary", ""),
        before_snapshot={"allocations": previous_allocations},
        after_snapshot={"allocations": allocations},
        impact_snapshot=result.get("impact", {}),
    )
    db.add(plan_row)

    for alloc in allocations:
        db.add(
            Allocation(
                id=f"ALLOC-{uuid.uuid4().hex[:8].upper()}",
                plan_id=plan_id,
                ngo_id=alloc["id"],
                vehicle_id=alloc.get("vehicle_id"),
                meals_allocated=alloc["meals"],
                meals_delivered=req.completed.get(alloc["id"], 0),
                eta_minutes=alloc["eta"],
                distance_km=alloc.get("distance_km", alloc["km"]),
                routing_source=alloc.get("routing_source", "estimated_fallback"),
                route_geometry=alloc.get("route_geometry", []),
                status="planned",
            )
        )

    if disruption:
        db.add(
            DisruptionEvent(
                id=f"DISR-{uuid.uuid4().hex[:8].upper()}",
                plan_id=plan_id,
                disruption_type=disruption["disruption_type"],
                target_id=disruption.get("target_id"),
                payload=disruption,
                resolution_summary=result.get("summary", ""),
            )
        )

    for log in result.get("logs", []):
        db.add(
            AgentLog(
                id=f"LOG-{uuid.uuid4().hex[:8].upper()}",
                plan_id=plan_id,
                agent_name=log.get("agent", "System"),
                tool_name=log.get("tool", "unknown"),
                status=log.get("status", "ok"),
                detail=log.get("detail", ""),
                execution_mode=log.get("execution_mode", "deterministic"),
            )
        )

    db.commit()

    return {
        "plan_id": plan_id,
        "version": version,
        "status": status,
        "blocked": bool(result.get("blocked", False)),
        "allocations": allocations,
        "unallocated": result.get("unallocated", 0),
        "completed": req.completed,
        "solver_status": result.get("solver_status", "NOT_RUN"),
        "impact": result.get("impact", {}),
        "before_after": result.get("before_after", {}),
        "mode": result.get("mode", "Deterministic fallback"),
        "llm_model": result.get("llm_model"),
        "summary": result.get("summary", ""),
        "logs": result.get("logs", []),
        "donor": donor_dict,
    }


def apply_disruption_and_replan(db: Session, req: DisruptionRequest) -> dict[str, Any]:
    """Handle all 6 disruption types and trigger full stateful dynamic replanning."""
    excluded = list(req.excluded)
    capacity_overrides = dict(req.capacity_overrides)
    broken_vehicles = list(req.broken_vehicles)
    minutes = req.minutes
    delay_minutes = 0
    urgent_ngo_id = None
    urgent_meals = 0

    if req.disruption_type == "ngo_rejection":
        if not req.target_id:
            raise HTTPException(status_code=400, detail="target_id required for ngo_rejection")
        if req.target_id not in excluded:
            excluded.append(req.target_id)

    elif req.disruption_type == "capacity_reduction":
        if not req.target_id or req.new_capacity is None:
            raise HTTPException(status_code=400, detail="target_id and new_capacity required for capacity_reduction")
        completed_for_target = req.completed.get(req.target_id, 0)
        capacity_overrides[req.target_id] = max(completed_for_target, req.new_capacity)

    elif req.disruption_type == "delivery_delay":
        delay_minutes = req.delay_minutes or 25

    elif req.disruption_type == "vehicle_breakdown":
        if not req.target_id:
            raise HTTPException(status_code=400, detail="target_id required for vehicle_breakdown")
        if req.target_id not in broken_vehicles:
            broken_vehicles.append(req.target_id)

    elif req.disruption_type == "expiry_constraint":
        if req.new_expiry_minutes is None:
            raise HTTPException(status_code=400, detail="new_expiry_minutes required for expiry_constraint")
        minutes = req.new_expiry_minutes

    elif req.disruption_type == "urgent_requirement":
        urgent_ngo_id = req.urgent_ngo_id or req.target_id
        urgent_meals = req.urgent_meals or 50
        if not urgent_ngo_id:
            raise HTTPException(status_code=400, detail="urgent_ngo_id or target_id required for urgent_requirement")

    plan_req = PlanRequest(
        meals=req.meals,
        minutes=minutes,
        verified=req.verified,
        excluded=excluded,
        completed=req.completed,
        delay_minutes=delay_minutes,
        capacity_overrides=capacity_overrides,
        broken_vehicles=broken_vehicles,
        urgent_ngo_id=urgent_ngo_id,
        urgent_meals=urgent_meals,
        previous_plan_id=req.plan_id,
    )
    return execute_rescue_plan(db, plan_req, disruption=req.model_dump())


def confirm_delivery(db: Session, req: DeliveryConfirmRequest) -> dict[str, Any]:
    """Confirm meals delivered for an allocation and persist Delivery record."""
    alloc = (
        db.query(Allocation)
        .filter(Allocation.plan_id == req.plan_id, Allocation.ngo_id == req.ngo_id)
        .first()
    )
    if alloc is None:
        raise HTTPException(status_code=404, detail="Allocation not found for plan_id and ngo_id")

    if alloc.meals_delivered + req.meals_confirmed > alloc.meals_allocated:
        raise HTTPException(status_code=400, detail="Confirmed meals exceed allocated meals for this NGO")

    alloc.meals_delivered += req.meals_confirmed
    if alloc.meals_delivered >= alloc.meals_allocated:
        alloc.status = "delivered"

    delivery = Delivery(
        id=f"DEL-{uuid.uuid4().hex[:8].upper()}",
        allocation_id=alloc.id,
        ngo_id=req.ngo_id,
        meals_confirmed=req.meals_confirmed,
        confirmed_by=req.confirmed_by,
        notes=req.notes,
    )
    db.add(delivery)
    db.commit()

    all_allocs = db.query(Allocation).filter(Allocation.plan_id == req.plan_id).all()
    completed_map = {a.ngo_id: a.meals_delivered for a in all_allocs if a.meals_delivered > 0}
    return {
        "delivery_id": delivery.id,
        "plan_id": req.plan_id,
        "ngo_id": req.ngo_id,
        "meals_confirmed": req.meals_confirmed,
        "allocation_delivered_total": alloc.meals_delivered,
        "completed": completed_map,
    }
