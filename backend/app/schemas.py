from typing import Any, Literal
from pydantic import BaseModel, Field


DisruptionType = Literal[
    "ngo_rejection",
    "capacity_reduction",
    "delivery_delay",
    "vehicle_breakdown",
    "expiry_constraint",
    "urgent_requirement",
]


class PlanRequest(BaseModel):
    meals: int = Field(300, ge=1, le=10000)
    minutes: int = Field(90, ge=0, le=1440)
    verified: bool = False
    excluded: list[str] = Field(default_factory=list)
    completed: dict[str, int] = Field(default_factory=dict)
    donation_id: str | None = None
    delay_minutes: int = Field(0, ge=0, le=600)
    capacity_overrides: dict[str, int] = Field(default_factory=dict)
    broken_vehicles: list[str] = Field(default_factory=list)
    urgent_ngo_id: str | None = None
    urgent_meals: int = Field(0, ge=0, le=5000)
    previous_plan_id: str | None = None


class DisruptionRequest(BaseModel):
    plan_id: str | None = None
    disruption_type: DisruptionType
    target_id: str | None = None
    new_capacity: int | None = Field(default=None, ge=0, le=10000)
    delay_minutes: int | None = Field(default=None, ge=1, le=600)
    new_expiry_minutes: int | None = Field(default=None, ge=0, le=1440)
    urgent_ngo_id: str | None = None
    urgent_meals: int | None = Field(default=None, ge=1, le=5000)
    note: str = ""
    meals: int = Field(300, ge=1, le=10000)
    minutes: int = Field(90, ge=0, le=1440)
    verified: bool = True
    excluded: list[str] = Field(default_factory=list)
    completed: dict[str, int] = Field(default_factory=dict)
    capacity_overrides: dict[str, int] = Field(default_factory=dict)
    broken_vehicles: list[str] = Field(default_factory=list)


class DeliveryConfirmRequest(BaseModel):
    plan_id: str = Field(..., min_length=1, max_length=64)
    ngo_id: str = Field(..., min_length=1, max_length=64)
    meals_confirmed: int = Field(..., ge=1, le=10000)
    confirmed_by: str = Field("Field Coordinator", min_length=1, max_length=120)
    notes: str = Field("", max_length=500)


class DonorCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    donor_type: str = Field("Event / Banquet", min_length=1, max_length=100)
    address: str = Field(..., min_length=1, max_length=300)
    lat: float = Field(28.5706, ge=-90, le=90)
    lon: float = Field(77.3261, ge=-180, le=180)
    contact_name: str = Field("Coordinator", min_length=1, max_length=120)


class DonorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    donor_type: str | None = Field(default=None, min_length=1, max_length=100)
    address: str | None = Field(default=None, min_length=1, max_length=300)
    contact_name: str | None = Field(default=None, min_length=1, max_length=120)


class DonationUpdate(BaseModel):
    human_verified: bool | None = None
    status: Literal["pending", "verified", "planned", "delivered", "expired"] | None = None
    safety_notes: str | None = Field(default=None, max_length=500)


class NGOCreate(BaseModel):
    id: str | None = Field(default=None, min_length=1, max_length=32)
    name: str = Field(..., min_length=1, max_length=200)
    capacity: int = Field(..., ge=1, le=10000)
    km: float = Field(..., ge=0.1, le=500)
    lat: float = Field(..., ge=-90, le=90)
    lon: float = Field(..., ge=-180, le=180)
    priority_score: int = Field(5, ge=1, le=10)
    dietary_tags: list[str] = Field(default_factory=lambda: ["vegetarian", "cooked"])


class NGOUpdate(BaseModel):
    capacity: int | None = Field(default=None, ge=0, le=10000)
    active: bool | None = None
    priority_score: int | None = Field(default=None, ge=1, le=10)


class DonationCreate(BaseModel):
    donor_id: str = Field(..., min_length=1, max_length=64)
    title: str = Field(..., min_length=1, max_length=200)
    food_type: str = Field("Cooked Vegetarian Meals", min_length=1, max_length=120)
    meals_available: int = Field(..., ge=1, le=10000)
    expiry_minutes: int = Field(..., ge=0, le=1440)
    storage_temp: str = Field("Hot-held > 60C", min_length=1, max_length=100)
    human_verified: bool = False
    safety_notes: str = Field("", max_length=500)
