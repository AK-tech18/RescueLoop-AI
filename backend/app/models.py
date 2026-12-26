from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Donor(Base):
    __tablename__ = "donors"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    donor_type = Column(String, default="Event / Banquet")
    address = Column(String, nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    contact_name = Column(String, default="Demo Coordinator")
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

    donations = relationship("Donation", back_populates="donor")


class NGO(Base):
    __tablename__ = "ngos"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    capacity = Column(Integer, nullable=False)
    current_load = Column(Integer, default=0)
    km = Column(Float, nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    priority_score = Column(Integer, default=5)
    dietary_tags = Column(JSON, default=list)
    active = Column(Boolean, default=True)
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    capacity_meals = Column(Integer, nullable=False)
    status = Column(String, default="available")  # available | in_transit | broken_down
    speed_kmh = Column(Float, default=20.0)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    is_demo = Column(Boolean, default=True)


class Donation(Base):
    __tablename__ = "donations"

    id = Column(String, primary_key=True, index=True)
    donor_id = Column(String, ForeignKey("donors.id"), nullable=False)
    title = Column(String, nullable=False)
    food_type = Column(String, default="Cooked Vegetarian Meals")
    meals_available = Column(Integer, nullable=False)
    meals_delivered = Column(Integer, default=0)
    expiry_minutes = Column(Integer, nullable=False)
    storage_temp = Column(String, default="Hot-held > 60C")
    human_verified = Column(Boolean, default=False)
    safety_notes = Column(Text, default="")
    status = Column(String, default="pending")  # pending | planned | in_transit | completed | blocked
    is_demo = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)

    donor = relationship("Donor", back_populates="donations")
    plans = relationship("RescuePlan", back_populates="donation")


class RescuePlan(Base):
    __tablename__ = "rescue_plans"

    id = Column(String, primary_key=True, index=True)
    donation_id = Column(String, ForeignKey("donations.id"), nullable=True)
    version = Column(Integer, default=1)
    status = Column(String, default="active")  # active | superseded | blocked | completed
    total_meals = Column(Integer, nullable=False)
    allocated_meals = Column(Integer, default=0)
    unallocated_meals = Column(Integer, default=0)
    mode = Column(String, default="Deterministic fallback")
    summary = Column(Text, default="")
    before_snapshot = Column(JSON, default=dict)
    after_snapshot = Column(JSON, default=dict)
    impact_snapshot = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)

    donation = relationship("Donation", back_populates="plans")
    allocations = relationship("Allocation", back_populates="plan", cascade="all, delete-orphan")
    disruptions = relationship("DisruptionEvent", back_populates="plan", cascade="all, delete-orphan")
    agent_logs = relationship("AgentLog", back_populates="plan", cascade="all, delete-orphan")


class Allocation(Base):
    __tablename__ = "allocations"

    id = Column(String, primary_key=True, index=True)
    plan_id = Column(String, ForeignKey("rescue_plans.id"), nullable=False)
    ngo_id = Column(String, ForeignKey("ngos.id"), nullable=False)
    vehicle_id = Column(String, ForeignKey("vehicles.id"), nullable=True)
    meals_allocated = Column(Integer, nullable=False)
    meals_delivered = Column(Integer, default=0)
    eta_minutes = Column(Integer, nullable=False)
    distance_km = Column(Float, nullable=False)
    routing_source = Column(String, default="estimated_fallback")
    route_geometry = Column(JSON, default=list)
    status = Column(String, default="planned")  # planned | in_transit | delivered | rejected | cancelled

    plan = relationship("RescuePlan", back_populates="allocations")
    deliveries = relationship("Delivery", back_populates="allocation", cascade="all, delete-orphan")


class Delivery(Base):
    __tablename__ = "deliveries"

    id = Column(String, primary_key=True, index=True)
    allocation_id = Column(String, ForeignKey("allocations.id"), nullable=False)
    ngo_id = Column(String, nullable=False)
    meals_confirmed = Column(Integer, nullable=False)
    confirmed_by = Column(String, default="Field Coordinator")
    notes = Column(Text, default="")
    confirmed_at = Column(DateTime, default=utcnow)

    allocation = relationship("Allocation", back_populates="deliveries")


class DisruptionEvent(Base):
    __tablename__ = "disruption_events"

    id = Column(String, primary_key=True, index=True)
    plan_id = Column(String, ForeignKey("rescue_plans.id"), nullable=False)
    disruption_type = Column(String, nullable=False)
    target_id = Column(String, nullable=True)
    payload = Column(JSON, default=dict)
    resolution_summary = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)

    plan = relationship("RescuePlan", back_populates="disruptions")


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(String, primary_key=True, index=True)
    plan_id = Column(String, ForeignKey("rescue_plans.id"), nullable=False)
    agent_name = Column(String, nullable=False)
    tool_name = Column(String, nullable=False)
    status = Column(String, default="ok")
    detail = Column(Text, nullable=False)
    execution_mode = Column(String, default="deterministic")
    created_at = Column(DateTime, default=utcnow)

    plan = relationship("RescuePlan", back_populates="agent_logs")
