from sqlalchemy.orm import Session

from app.models import Donation, Donor, NGO, Vehicle

DEMO_DONOR = {
    "id": "DONOR-NOIDA-1",
    "name": "Royal Heritage Banquet, Sector 18, Noida (Demo)",
    "donor_type": "Wedding Banquet",
    "address": "Sector 18, Noida, UP (Fictional Demo Location)",
    "lat": 28.5706,
    "lon": 77.3261,
    "contact_name": "Demo Banquet Manager",
    "is_demo": True,
}

DEMO_NGOS = [
    {
        "id": "A",
        "name": "Hope Kitchen (demo)",
        "capacity": 100,
        "current_load": 0,
        "km": 2.0,
        "lat": 28.58,
        "lon": 77.34,
        "priority_score": 8,
        "dietary_tags": ["vegetarian", "cooked"],
        "active": True,
        "is_demo": True,
    },
    {
        "id": "B",
        "name": "Community Table (demo)",
        "capacity": 150,
        "current_load": 0,
        "km": 4.0,
        "lat": 28.59,
        "lon": 77.37,
        "priority_score": 9,
        "dietary_tags": ["vegetarian", "cooked"],
        "active": True,
        "is_demo": True,
    },
    {
        "id": "C",
        "name": "Care Collective (demo)",
        "capacity": 50,
        "current_load": 0,
        "km": 6.0,
        "lat": 28.55,
        "lon": 77.38,
        "priority_score": 7,
        "dietary_tags": ["vegetarian", "cooked"],
        "active": True,
        "is_demo": True,
    },
    {
        "id": "D",
        "name": "Open Hands (demo)",
        "capacity": 150,
        "current_load": 0,
        "km": 8.0,
        "lat": 28.54,
        "lon": 77.40,
        "priority_score": 6,
        "dietary_tags": ["vegetarian", "cooked"],
        "active": True,
        "is_demo": True,
    },
]

DEMO_VEHICLES = [
    {
        "id": "V1",
        "name": "Insulated Van 01 (Demo)",
        "capacity_meals": 180,
        "status": "available",
        "speed_kmh": 20.0,
        "lat": 28.5706,
        "lon": 77.3261,
        "is_demo": True,
    },
    {
        "id": "V2",
        "name": "Rescue Van 02 (Demo)",
        "capacity_meals": 150,
        "status": "available",
        "speed_kmh": 20.0,
        "lat": 28.5720,
        "lon": 77.3300,
        "is_demo": True,
    },
    {
        "id": "V3",
        "name": "Rapid E-Rickshaw 03 (Demo)",
        "capacity_meals": 80,
        "status": "available",
        "speed_kmh": 16.0,
        "lat": 28.5680,
        "lon": 77.3250,
        "is_demo": True,
    },
]

DEMO_DONATION = {
    "id": "DON-WEDDING-300",
    "donor_id": "DONOR-NOIDA-1",
    "title": "Noida Wedding Surplus — Vegetarian Thali & Pulao (Demo)",
    "food_type": "Cooked Vegetarian Meals",
    "meals_available": 300,
    "meals_delivered": 0,
    "expiry_minutes": 90,
    "storage_temp": "Hot-held > 60C in sealed chafing containers",
    "human_verified": False,
    "safety_notes": "Requires human coordinator inspection before dispatch.",
    "status": "pending",
    "is_demo": True,
}


def seed_demo_data(db: Session) -> None:
    """Idempotently seed fictional Noida wedding demo data without duplicates."""
    if db.query(Donor).filter(Donor.id == DEMO_DONOR["id"]).first() is None:
        db.add(Donor(**DEMO_DONOR))

    for ngo_data in DEMO_NGOS:
        if db.query(NGO).filter(NGO.id == ngo_data["id"]).first() is None:
            db.add(NGO(**ngo_data))

    for vehicle_data in DEMO_VEHICLES:
        if db.query(Vehicle).filter(Vehicle.id == vehicle_data["id"]).first() is None:
            db.add(Vehicle(**vehicle_data))

    if db.query(Donation).filter(Donation.id == DEMO_DONATION["id"]).first() is None:
        db.add(Donation(**DEMO_DONATION))

    db.commit()
