from typing import Any
from ortools.sat.python import cp_model


def solve_allocations(
    candidates: list[dict[str, Any]],
    remaining_meals: int,
    completed: dict[str, int],
    vehicles: list[dict[str, Any]],
    urgent_ngo_id: str | None = None,
    urgent_meals: int = 0,
) -> dict[str, Any]:
    """Run OR-Tools CP-SAT constrained optimization over feasible NGOs and active vehicles."""
    if remaining_meals <= 0 or not candidates:
        return {
            "allocations": [],
            "unallocated": max(0, remaining_meals),
            "solver_status": "NO_CANDIDATES_OR_ZERO_REMAINING",
            "vehicle_capacity_total": sum(v["capacity_meals"] for v in vehicles),
        }

    total_vehicle_cap = sum(v["capacity_meals"] for v in vehicles)
    effective_meal_cap = min(remaining_meals, total_vehicle_cap) if vehicles else 0
    if effective_meal_cap <= 0:
        return {
            "allocations": [],
            "unallocated": remaining_meals,
            "solver_status": "NO_AVAILABLE_VEHICLES",
            "vehicle_capacity_total": 0,
        }

    model = cp_model.CpModel()
    decision_vars = []
    for ngo in candidates:
        already_done = completed.get(ngo["id"], 0)
        avail_cap = max(0, int(ngo["capacity"]) - already_done)
        var = model.NewIntVar(0, avail_cap, f"ngo_{ngo['id']}")
        decision_vars.append((ngo, var, avail_cap))

    model.Add(sum(var for _, var, _ in decision_vars) <= effective_meal_cap)

    objective_terms = []
    for ngo, var, _ in decision_vars:
        # Maximize rescued meals first (10000), weighted by priority and proximity
        priority_bonus = int(ngo.get("priority_score", 5)) * 20
        urgent_bonus = 500 if urgent_ngo_id and ngo["id"] == urgent_ngo_id else 0
        distance_penalty = int(round(float(ngo.get("distance_km", ngo.get("km", 5))) * 10))
        weight = max(1, 10000 + priority_bonus + urgent_bonus - distance_penalty)
        objective_terms.append(var * weight)

    model.Maximize(sum(objective_terms))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 3.0
    status = solver.Solve(model)
    status_name = solver.StatusName(status)

    allocations: list[dict[str, Any]] = []
    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        # Assign available vehicles greedily by capacity fit
        remaining_vehicles = [dict(v) for v in vehicles]
        for ngo, var, _ in decision_vars:
            meals_qty = int(solver.Value(var))
            if meals_qty <= 0:
                continue
            assigned_vehicle = None
            for veh in remaining_vehicles:
                if veh["capacity_meals"] >= meals_qty:
                    assigned_vehicle = veh
                    remaining_vehicles.remove(veh)
                    break
            if assigned_vehicle is None and remaining_vehicles:
                assigned_vehicle = max(remaining_vehicles, key=lambda v: v["capacity_meals"])
                remaining_vehicles.remove(assigned_vehicle)

            allocations.append(
                {
                    "id": ngo["id"],
                    "name": ngo["name"],
                    "capacity": ngo["capacity"],
                    "km": ngo["km"],
                    "distance_km": ngo.get("distance_km", ngo["km"]),
                    "lat": ngo["lat"],
                    "lon": ngo["lon"],
                    "meals": meals_qty,
                    "eta": ngo["eta"],
                    "routing_source": ngo.get("routing_source", "estimated_fallback"),
                    "route_geometry": ngo.get("route_geometry", []),
                    "vehicle_id": assigned_vehicle["id"] if assigned_vehicle else None,
                    "vehicle_name": assigned_vehicle["name"] if assigned_vehicle else "Unassigned",
                    "priority_score": ngo.get("priority_score", 5),
                }
            )

    allocated_total = sum(item["meals"] for item in allocations)
    return {
        "allocations": allocations,
        "unallocated": max(0, remaining_meals - allocated_total),
        "solver_status": status_name,
        "vehicle_capacity_total": total_vehicle_cap,
    }
