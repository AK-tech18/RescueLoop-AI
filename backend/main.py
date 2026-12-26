from contextlib import asynccontextmanager
import logging
import uuid
from fastapi import Depends, FastAPI, HTTPException, Request as FastAPIRequest
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.security import check_ai_rate_limit, check_write_rate_limit, verify_write_access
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
from app.schemas import (
    DeliveryConfirmRequest,
    DisruptionRequest,
    DonationCreate,
    DonationUpdate,
    DonorCreate,
    DonorUpdate,
    NGOCreate,
    NGOUpdate,
    PlanRequest,
)
from app.seed import seed_demo_data
from app.services.planner_service import (
    apply_disruption_and_replan,
    confirm_delivery,
    execute_rescue_plan,
)

# Backwards-compatible alias for existing tests/imports
Request = PlanRequest


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


logger = logging.getLogger("rescueloop.api")

app = FastAPI(title=settings.APP_TITLE, version=settings.APP_VERSION, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Session-ID", "X-Admin-Key"],
)


@app.middleware("http")
async def limit_request_size(request: FastAPIRequest, call_next):
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
        return JSONResponse(status_code=413, content={"detail": "Request payload too large"})
    return await call_next(request)


@app.exception_handler(Exception)
async def sanitized_exception_handler(_: FastAPIRequest, exc: Exception):
    logger.exception("Unhandled error: %s", type(exc).__name__)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health")
def health():
    return {
        "status": "ok",
        "version": settings.APP_VERSION,
        "groq_configured": bool(settings.GROQ_API_KEY),
        "groq_model": settings.GROQ_MODEL,
        "osrm_enabled": settings.OSRM_ENABLED,
    }


@app.get("/recipients")
def recipients(db: Session = Depends(get_db)):
    seed_demo_data(db)
    return [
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
            "is_demo": n.is_demo,
        }
        for n in db.query(NGO).order_by(NGO.id).all()
    ]


@app.post("/recipients", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def create_recipient(payload: NGOCreate, db: Session = Depends(get_db)):
    ngo_id = payload.id or f"NGO-{uuid.uuid4().hex[:4].upper()}"
    if db.query(NGO).filter(NGO.id == ngo_id).first():
        raise HTTPException(status_code=400, detail="NGO id already exists")
    ngo = NGO(
        id=ngo_id,
        name=payload.name,
        capacity=payload.capacity,
        km=payload.km,
        lat=payload.lat,
        lon=payload.lon,
        priority_score=payload.priority_score,
        dietary_tags=payload.dietary_tags,
        is_demo=False,
    )
    db.add(ngo)
    db.commit()
    return {"id": ngo.id, "name": ngo.name, "capacity": ngo.capacity}


@app.patch("/recipients/{ngo_id}", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def update_recipient(ngo_id: str, payload: NGOUpdate, db: Session = Depends(get_db)):
    ngo = db.query(NGO).filter(NGO.id == ngo_id).first()
    if not ngo:
        raise HTTPException(status_code=404, detail="NGO not found")
    if payload.capacity is not None:
        ngo.capacity = payload.capacity
    if payload.active is not None:
        ngo.active = payload.active
    if payload.priority_score is not None:
        ngo.priority_score = payload.priority_score
    db.commit()
    return {"id": ngo.id, "capacity": ngo.capacity, "active": ngo.active, "priority_score": ngo.priority_score}


@app.get("/donors")
def list_donors(db: Session = Depends(get_db)):
    seed_demo_data(db)
    return [
        {
            "id": d.id,
            "name": d.name,
            "donor_type": d.donor_type,
            "address": d.address,
            "lat": d.lat,
            "lon": d.lon,
            "contact_name": d.contact_name,
            "is_demo": d.is_demo,
        }
        for d in db.query(Donor).all()
    ]


@app.post("/donors", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def create_donor(payload: DonorCreate, db: Session = Depends(get_db)):
    donor = Donor(
        id=f"DONOR-{uuid.uuid4().hex[:6].upper()}",
        name=payload.name,
        donor_type=payload.donor_type,
        address=payload.address,
        lat=payload.lat,
        lon=payload.lon,
        contact_name=payload.contact_name,
        is_demo=False,
    )
    db.add(donor)
    db.commit()
    return {"id": donor.id, "name": donor.name}


@app.patch("/donors/{donor_id}", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def update_donor(donor_id: str, payload: DonorUpdate, db: Session = Depends(get_db)):
    donor = db.query(Donor).filter(Donor.id == donor_id).first()
    if not donor:
        raise HTTPException(status_code=404, detail="Donor not found")
    if payload.name is not None:
        donor.name = payload.name
    if payload.donor_type is not None:
        donor.donor_type = payload.donor_type
    if payload.address is not None:
        donor.address = payload.address
    if payload.contact_name is not None:
        donor.contact_name = payload.contact_name
    db.commit()
    return {"id": donor.id, "name": donor.name}


@app.get("/donations")
def list_donations(db: Session = Depends(get_db)):
    seed_demo_data(db)
    return [
        {
            "id": d.id,
            "donor_id": d.donor_id,
            "title": d.title,
            "food_type": d.food_type,
            "meals_available": d.meals_available,
            "meals_delivered": d.meals_delivered,
            "expiry_minutes": d.expiry_minutes,
            "storage_temp": d.storage_temp,
            "human_verified": d.human_verified,
            "safety_notes": d.safety_notes,
            "status": d.status,
            "is_demo": d.is_demo,
        }
        for d in db.query(Donation).all()
    ]


@app.post("/donations", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def create_donation(payload: DonationCreate, db: Session = Depends(get_db)):
    if not db.query(Donor).filter(Donor.id == payload.donor_id).first():
        raise HTTPException(status_code=404, detail="Donor not found")
    donation = Donation(
        id=f"DON-{uuid.uuid4().hex[:6].upper()}",
        donor_id=payload.donor_id,
        title=payload.title,
        food_type=payload.food_type,
        meals_available=payload.meals_available,
        expiry_minutes=payload.expiry_minutes,
        storage_temp=payload.storage_temp,
        human_verified=payload.human_verified,
        safety_notes=payload.safety_notes,
        is_demo=False,
    )
    db.add(donation)
    db.commit()
    return {"id": donation.id, "title": donation.title}


@app.patch("/donations/{donation_id}", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def update_donation(donation_id: str, payload: DonationUpdate, db: Session = Depends(get_db)):
    donation = db.query(Donation).filter(Donation.id == donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    if payload.human_verified is not None:
        donation.human_verified = payload.human_verified
    if payload.status is not None:
        donation.status = payload.status
    if payload.safety_notes is not None:
        donation.safety_notes = payload.safety_notes
    db.commit()
    return {"id": donation.id, "human_verified": donation.human_verified, "status": donation.status}


@app.get("/impact")
def get_impact(db: Session = Depends(get_db)):
    seed_demo_data(db)
    plans = db.query(RescuePlan).order_by(RescuePlan.created_at.asc()).all()
    deliveries = db.query(Delivery).all()
    disruptions = db.query(DisruptionEvent).all()
    ngos = {n.id: n for n in db.query(NGO).all()}
    allocations = db.query(Allocation).all()

    confirmed_delivered = sum(d.meals_confirmed for d in deliveries)
    latest_plan = plans[-1] if plans else None
    latest_planned = latest_plan.allocated_meals if latest_plan else 0
    latest_total = latest_plan.total_meals if latest_plan else 0
    latest_unallocated = latest_plan.unallocated_meals if latest_plan else 0

    ngo_totals: dict[str, dict] = {}
    for a in allocations:
        if latest_plan and a.plan_id == latest_plan.id:
            ngo_name = ngos[a.ngo_id].name if a.ngo_id in ngos else a.ngo_id
            ngo_totals[a.ngo_id] = {
                "ngo_id": a.ngo_id,
                "name": ngo_name,
                "planned": a.meals_allocated,
                "delivered": a.meals_delivered,
            }

    disruption_counts: dict[str, int] = {}
    for d in disruptions:
        disruption_counts[d.disruption_type] = disruption_counts.get(d.disruption_type, 0) + 1

    effective_rescued = max(confirmed_delivered, latest_planned)
    food_kg_est = round(effective_rescued * 0.4, 1)
    co2e_kg_est = round(food_kg_est * 2.5, 1)
    completion_pct = round((confirmed_delivered / latest_planned) * 100.0, 1) if latest_planned > 0 else 0.0

    return {
        "total_plans": len(plans),
        "total_disruptions": len(disruptions),
        "confirmed_meals_delivered": confirmed_delivered,
        "latest_planned_meals": latest_planned,
        "latest_total_meals": latest_total,
        "latest_unallocated_meals": latest_unallocated,
        "completion_rate_pct": completion_pct,
        "estimated_food_kg_diverted": food_kg_est,
        "estimated_co2e_kg_avoided": co2e_kg_est,
        "ngo_breakdown": list(ngo_totals.values()),
        "disruption_breakdown": [
            {"type": k, "count": v} for k, v in disruption_counts.items()
        ],
        "plan_snapshots": [
            {
                "plan_id": p.id,
                "version": p.version,
                "allocated": p.allocated_meals,
                "unallocated": p.unallocated_meals,
                "status": p.status,
            }
            for p in plans[-8:]
        ],
    }


@app.get("/vehicles")
def list_vehicles(db: Session = Depends(get_db)):
    seed_demo_data(db)
    return [
        {
            "id": v.id,
            "name": v.name,
            "capacity_meals": v.capacity_meals,
            "status": v.status,
            "speed_kmh": v.speed_kmh,
            "lat": v.lat,
            "lon": v.lon,
            "is_demo": v.is_demo,
        }
        for v in db.query(Vehicle).order_by(Vehicle.id).all()
    ]


def plan(r: PlanRequest):
    """Direct-callable helper preserved for backwards compatibility with existing tests."""
    Base.metadata.create_all(bind=engine)
    local_db = SessionLocal()
    try:
        return execute_rescue_plan(local_db, r)
    finally:
        local_db.close()


@app.post("/plan", dependencies=[Depends(verify_write_access), Depends(check_ai_rate_limit)])
def plan_route(r: PlanRequest, db: Session = Depends(get_db)):
    return execute_rescue_plan(db, r)


@app.post("/replan", dependencies=[Depends(verify_write_access), Depends(check_ai_rate_limit)])
def replan(r: DisruptionRequest, db: Session = Depends(get_db)):
    return apply_disruption_and_replan(db, r)


@app.post("/deliveries/confirm", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def confirm_delivery_endpoint(r: DeliveryConfirmRequest, db: Session = Depends(get_db)):
    return confirm_delivery(db, r)


@app.get("/plans")
def list_plans(db: Session = Depends(get_db)):
    plans = db.query(RescuePlan).order_by(RescuePlan.created_at.desc()).limit(20).all()
    return [
        {
            "id": p.id,
            "version": p.version,
            "status": p.status,
            "total_meals": p.total_meals,
            "allocated_meals": p.allocated_meals,
            "unallocated_meals": p.unallocated_meals,
            "mode": p.mode,
            "summary": p.summary,
            "impact": p.impact_snapshot,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        }
        for p in plans
    ]


@app.get("/disruptions")
def list_disruptions(db: Session = Depends(get_db)):
    events = db.query(DisruptionEvent).order_by(DisruptionEvent.created_at.desc()).limit(25).all()
    return [
        {
            "id": e.id,
            "plan_id": e.plan_id,
            "disruption_type": e.disruption_type,
            "target_id": e.target_id,
            "payload": e.payload,
            "resolution_summary": e.resolution_summary,
            "created_at": e.created_at.isoformat() if e.created_at else None,
        }
        for e in events
    ]


@app.post("/demo/reset", dependencies=[Depends(verify_write_access), Depends(check_write_rate_limit)])
def reset_demo(db: Session = Depends(get_db)):
    db.query(AgentLog).delete()
    db.query(DisruptionEvent).delete()
    db.query(Delivery).delete()
    db.query(Allocation).delete()
    db.query(RescuePlan).delete()
    db.query(Donation).delete()
    db.query(Vehicle).delete()
    db.query(NGO).delete()
    db.query(Donor).delete()
    db.commit()
    seed_demo_data(db)
    return {"status": "reset_complete"}
