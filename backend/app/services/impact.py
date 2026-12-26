from typing import Any


KG_PER_MEAL = 0.4
CO2E_KG_PER_KG_FOOD = 2.5


def compute_impact(
    total_meals: int,
    allocated_meals: int,
    delivered_meals: int,
    unallocated_meals: int,
) -> dict[str, Any]:
    """Calculate deterministic environmental and social impact metrics from real plan/delivery counts."""
    effective_rescued = allocated_meals + delivered_meals
    diversion_rate = round((effective_rescued / total_meals) * 100.0, 1) if total_meals > 0 else 0.0
    food_kg = round(effective_rescued * KG_PER_MEAL, 1)
    co2e_kg = round(food_kg * CO2E_KG_PER_KG_FOOD, 1)
    confirmed_food_kg = round(delivered_meals * KG_PER_MEAL, 1)

    return {
        "total_meals": total_meals,
        "planned_meals": allocated_meals,
        "confirmed_delivered_meals": delivered_meals,
        "unallocated_meals": unallocated_meals,
        "waste_diversion_pct": diversion_rate,
        "estimated_food_kg_rescued": food_kg,
        "confirmed_food_kg_delivered": confirmed_food_kg,
        "estimated_co2e_kg_avoided": co2e_kg,
        "methodology": "Estimated at 0.4 kg/meal and 2.5 kg CO2e/kg food waste avoided",
    }
