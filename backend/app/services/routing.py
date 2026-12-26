import logging
import math
from typing import Any

import httpx

from app.config import settings

logger = logging.getLogger("rescueloop.routing")


def estimate_route(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
    fallback_km: float,
    speed_kmh: float = 20.0,
    delay_minutes: int = 0,
) -> dict[str, Any]:
    """Compute driving route via OSRM when reachable, otherwise return labeled fallback estimate."""
    handoff_buffer_min = 10
    if settings.OSRM_ENABLED:
        url = (
            f"{settings.OSRM_BASE_URL}/route/v1/driving/"
            f"{origin_lon},{origin_lat};{dest_lon},{dest_lat}"
            "?overview=full&geometries=geojson"
        )
        try:
            resp = httpx.get(url, timeout=settings.OSRM_TIMEOUT_SECONDS)
            if resp.status_code == 200:
                data = resp.json()
                routes = data.get("routes") or []
                if routes:
                    route = routes[0]
                    distance_km = round(route["distance"] / 1000.0, 2)
                    drive_min = math.ceil(route["duration"] / 60.0)
                    coords = [
                        [pt[1], pt[0]]
                        for pt in route.get("geometry", {}).get("coordinates", [])
                    ]
                    if not coords:
                        coords = [[origin_lat, origin_lon], [dest_lat, dest_lon]]
                    return {
                        "distance_km": distance_km,
                        "eta_minutes": drive_min + handoff_buffer_min + delay_minutes,
                        "routing_source": "osrm",
                        "route_geometry": coords,
                    }
        except Exception as exc:
            logger.info("OSRM unavailable, using fallback estimate: %s", type(exc).__name__)

    effective_speed = max(speed_kmh, 5.0)
    drive_min = math.ceil((fallback_km / effective_speed) * 60.0)
    return {
        "distance_km": round(fallback_km, 2),
        "eta_minutes": drive_min + handoff_buffer_min + delay_minutes,
        "routing_source": "estimated_fallback",
        "route_geometry": [[origin_lat, origin_lon], [dest_lat, dest_lon]],
    }
