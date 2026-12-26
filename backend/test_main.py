import os
import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("OSRM_ENABLED", "false")

from app.agents import groq_client
from app.database import Base, SessionLocal, engine
from app.models import AgentLog, DisruptionEvent, NGO, RescuePlan
from app.seed import seed_demo_data
from main import Request, app, plan


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


client = TestClient(app)


def test_blocked_unverified_and_zero_deadline():
    assert plan(Request())["blocked"] is True
    assert plan(Request(verified=True, minutes=0))["blocked"] is True


def test_noida_wedding_demo_replan_with_completed_preserved():
    # Step 1: Initial 300-meal plan
    initial = client.post("/plan", json={"meals": 300, "minutes": 90, "verified": True}).json()
    assert initial["blocked"] is False
    assert sum(a["meals"] for a in initial["allocations"]) == 300
    assert initial["unallocated"] == 0

    # Step 2: Confirm partial delivery to A (60 meals)
    alloc_a = next((a for a in initial["allocations"] if a["id"] == "A"), None)
    assert alloc_a is not None
    deliv = client.post(
        "/deliveries/confirm",
        json={"plan_id": initial["plan_id"], "ngo_id": "A", "meals_confirmed": 60},
    )
    assert deliv.status_code == 200
    assert deliv.json()["completed"]["A"] == 60

    # Step 3: Reject B while preserving A's 60 delivered meals
    replanned = client.post(
        "/replan",
        json={
            "plan_id": initial["plan_id"],
            "disruption_type": "ngo_rejection",
            "target_id": "B",
            "meals": 300,
            "minutes": 90,
            "verified": True,
            "completed": {"A": 60},
        },
    ).json()
    assert all(a["id"] != "B" for a in replanned["allocations"])
    assert sum(a["meals"] for a in replanned["allocations"]) == 240
    assert replanned["unallocated"] == 0
    assert replanned["before_after"]["has_disruption"] is True


def test_short_deadline_and_insufficient_capacity():
    short = plan(Request(verified=True, minutes=1))
    assert short["unallocated"] == 300

    over = plan(Request(verified=True, meals=600, minutes=120))
    allocated = sum(a["meals"] for a in over["allocations"])
    # Total NGO capacity is 450 and total vehicle capacity is 410
    assert allocated <= 410
    assert over["unallocated"] == 600 - allocated


def test_disruption_capacity_reduction():
    res = client.post(
        "/replan",
        json={
            "disruption_type": "capacity_reduction",
            "target_id": "B",
            "new_capacity": 50,
            "meals": 300,
            "minutes": 90,
            "verified": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    b_alloc = next((a for a in data["allocations"] if a["id"] == "B"), None)
    assert b_alloc is None or b_alloc["meals"] <= 50
    assert sum(a["meals"] for a in data["allocations"]) == 300


def test_disruption_delivery_delay():
    # Delay of 70 min: A (16+70=86 <= 90) is feasible; B (22+70=92 > 90) misses deadline
    res = client.post(
        "/replan",
        json={
            "disruption_type": "delivery_delay",
            "delay_minutes": 70,
            "meals": 150,
            "minutes": 90,
            "verified": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert [a["id"] for a in data["allocations"]] == ["A"]
    assert data["allocations"][0]["meals"] == 100
    assert data["unallocated"] == 50


def test_disruption_vehicle_breakdown():
    # Breakdown of V1 (180 meals) leaves V2 (150) + V3 (80) = 230 max capacity
    res = client.post(
        "/replan",
        json={
            "disruption_type": "vehicle_breakdown",
            "target_id": "V1",
            "meals": 300,
            "minutes": 90,
            "verified": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    allocated = sum(a["meals"] for a in data["allocations"])
    assert allocated == 230
    assert data["unallocated"] == 70
    assert all(a["vehicle_id"] != "V1" for a in data["allocations"])


def test_disruption_expiry_constraint():
    res = client.post(
        "/replan",
        json={
            "disruption_type": "expiry_constraint",
            "new_expiry_minutes": 20,
            "meals": 200,
            "minutes": 90,
            "verified": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert [a["id"] for a in data["allocations"]] == ["A"]
    assert data["allocations"][0]["meals"] == 100
    assert data["unallocated"] == 100


def test_disruption_urgent_requirement():
    res = client.post(
        "/replan",
        json={
            "disruption_type": "urgent_requirement",
            "urgent_ngo_id": "D",
            "urgent_meals": 100,
            "meals": 200,
            "minutes": 90,
            "verified": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert any(a["id"] == "D" and a["meals"] > 0 for a in data["allocations"])


def test_invalid_inputs_rejected():
    r1 = client.post("/plan", json={"meals": 300, "minutes": 90, "verified": True, "completed": {"Z": 10}})
    assert r1.status_code == 400

    r2 = client.post("/plan", json={"meals": 50, "minutes": 90, "verified": True, "completed": {"A": 60}})
    assert r2.status_code == 400

    r3 = client.post("/replan", json={"disruption_type": "ngo_rejection", "meals": 300, "minutes": 90})
    assert r3.status_code == 400


def test_groq_failure_falls_back_cleanly(monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("Simulated Groq API outage")

    monkeypatch.setattr(groq_client, "Groq", boom)
    monkeypatch.setattr(groq_client.settings, "GROQ_API_KEY", "fake-secret-do-not-leak")

    res = client.post("/plan", json={"meals": 100, "minutes": 90, "verified": True})
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "Deterministic fallback"
    assert "fake-secret-do-not-leak" not in str(data)


def test_database_persistence_and_idempotent_seed():
    db = SessionLocal()
    try:
        seed_demo_data(db)
        seed_demo_data(db)
        assert db.query(NGO).count() == 4
    finally:
        db.close()

    client.post("/replan", json={"disruption_type": "ngo_rejection", "target_id": "B", "meals": 300, "minutes": 90, "verified": True})
    assert len(client.get("/plans").json()) >= 1
    assert len(client.get("/disruptions").json()) >= 1

    db = SessionLocal()
    try:
        assert db.query(RescuePlan).count() >= 1
        assert db.query(DisruptionEvent).count() >= 1
        assert db.query(AgentLog).count() >= 5
    finally:
        db.close()


def test_crud_donations_donors_and_impact_endpoint():
    d = client.post(
        "/donors",
        json={"name": "Sector 62 Tech Park", "donor_type": "Cafeteria", "address": "Noida", "contact_name": "Anita"},
    )
    assert d.status_code == 200
    donor_id = d.json()["id"]

    upd_d = client.patch(f"/donors/{donor_id}", json={"contact_name": "Anita Sharma"})
    assert upd_d.status_code == 200

    don = client.post(
        "/donations",
        json={
            "donor_id": donor_id,
            "title": "Cafeteria Surplus",
            "food_type": "Cooked Meals",
            "meals_available": 100,
            "expiry_minutes": 90,
            "storage_temp": "Hot-held",
            "human_verified": True,
            "safety_notes": "Checked",
        },
    )
    assert don.status_code == 200
    don_id = don.json()["id"]

    upd_don = client.patch(f"/donations/{don_id}", json={"status": "planned"})
    assert upd_don.status_code == 200
    assert upd_don.json()["status"] == "planned"

    plan_res = client.post("/plan", json={"meals": 100, "minutes": 90, "verified": True}).json()
    assert all("duration_ms" in log and "io_details" in log for log in plan_res["logs"])

    impact_res = client.get("/impact")
    assert impact_res.status_code == 200
    assert impact_res.json()["total_plans"] >= 1


def test_session_isolation_and_shared_write_guard(monkeypatch, tmp_path):
    from app import database, security

    monkeypatch.setattr(database.settings, "SESSION_DB_DIR", str(tmp_path))
    sess_a = {"X-Session-ID": "sess_alpha_123456"}
    sess_b = {"X-Session-ID": "sess_beta_1234567"}

    res_a = client.post(
        "/donors",
        headers=sess_a,
        json={"name": "Isolated Donor A", "donor_type": "Hotel", "address": "Sector 18", "contact_name": "A"},
    )
    assert res_a.status_code == 200

    donors_a = [d["name"] for d in client.get("/donors", headers=sess_a).json()]
    donors_b = [d["name"] for d in client.get("/donors", headers=sess_b).json()]
    assert "Isolated Donor A" in donors_a
    assert "Isolated Donor A" not in donors_b

    # When ALLOW_SHARED_WRITES is False, writes without X-Session-ID or valid X-Admin-Key are rejected
    monkeypatch.setattr(security.settings, "ALLOW_SHARED_WRITES", False)
    monkeypatch.setattr(security.settings, "ADMIN_API_KEY", "unit-test-admin-key")
    blocked = client.post("/demo/reset")
    assert blocked.status_code == 403
    allowed_admin = client.post("/demo/reset", headers={"X-Admin-Key": "unit-test-admin-key"})
    assert allowed_admin.status_code == 200
    allowed_sess = client.post("/demo/reset", headers=sess_a)
    assert allowed_sess.status_code == 200


def test_rate_limit_and_status_validation(monkeypatch):
    from app import security

    bad_status = client.patch("/donations/DON-NONEXISTENT", json={"status": "invalid_status"})
    assert bad_status.status_code == 422

    monkeypatch.setattr(security.settings, "RATE_LIMIT_ENABLED", True)
    monkeypatch.setattr(security.settings, "RATE_LIMIT_AI_PER_MINUTE", 2)
    security._limiter._buckets.clear()

    r1 = client.post("/plan", json={"meals": 50, "minutes": 90, "verified": False})
    r2 = client.post("/plan", json={"meals": 50, "minutes": 90, "verified": False})
    r3 = client.post("/plan", json={"meals": 50, "minutes": 90, "verified": False})
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    security._limiter._buckets.clear()
