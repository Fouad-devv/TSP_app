import logging
import os

import numpy as np
import requests
from geopy.distance import geodesic

logger = logging.getLogger(__name__)

OSRM_BASE_URL = os.getenv("OSRM_BASE_URL", "http://router.project-osrm.org")
OSRM_TIMEOUT = 60


def build_distance_matrix_geopy(villes: list) -> np.ndarray:
    """N×N geodesic (crow-flies) distance matrix in km."""
    n = len(villes)
    matrix = np.zeros((n, n), dtype=np.float64)
    for i in range(n):
        for j in range(n):
            if i != j:
                matrix[i][j] = geodesic(
                    (villes[i].lat, villes[i].lng),
                    (villes[j].lat, villes[j].lng),
                ).kilometers
    return matrix


def build_distance_matrix_osrm(villes: list) -> np.ndarray:
    """N×N road-distance matrix in km via OSRM /table API."""
    coords_str = ";".join(f"{v.lng},{v.lat}" for v in villes)
    url = f"{OSRM_BASE_URL}/table/v1/driving/{coords_str}"

    resp = requests.get(url, params={"annotations": "distance"}, timeout=OSRM_TIMEOUT)
    resp.raise_for_status()
    data = resp.json()

    if data.get("code") != "Ok":
        raise ValueError(f"OSRM code={data.get('code')}: {data.get('message', '')}")

    distances = data.get("distances")
    if distances is None:
        raise ValueError("OSRM response missing 'distances'")

    matrix = np.array(
        [[d if d is not None else 999_999_000 for d in row] for row in distances],
        dtype=np.float64,
    ) / 1000.0  # metres → km

    np.nan_to_num(matrix, nan=999_999.0, copy=False)
    return matrix


build_geodesic_matrix = build_distance_matrix_geopy


def get_road_geometry(waypoints: list) -> list:
    """
    Fetch actual road geometry from OSRM for an ordered list of stops.
    waypoints: list of (lat, lng) tuples  (stop order from solver)
    Returns:   list of [lat, lng] pairs following real roads (for Leaflet)
    Falls back to straight lines if OSRM is unavailable.
    """
    if len(waypoints) < 2:
        return [[lat, lng] for lat, lng in waypoints]

    coords_str = ";".join(f"{lng},{lat}" for lat, lng in waypoints)
    url = f"{OSRM_BASE_URL}/route/v1/driving/{coords_str}"

    try:
        resp = requests.get(
            url,
            params={"overview": "full", "geometries": "geojson"},
            timeout=OSRM_TIMEOUT,
        )
        resp.raise_for_status()
        data = resp.json()

        if data.get("code") == "Ok" and data.get("routes"):
            # OSRM returns [lng, lat] — flip to [lat, lng] for Leaflet
            return [
                [coord[1], coord[0]]
                for coord in data["routes"][0]["geometry"]["coordinates"]
            ]
    except Exception as exc:
        logger.warning("OSRM route geometry failed (%s) — using straight lines.", exc)

    # Fallback: straight lines between waypoints
    return [[lat, lng] for lat, lng in waypoints]


def build_distance_matrix(villes: list) -> np.ndarray:
    """Build distance matrix: tries OSRM first, falls back to geopy."""
    n = len(villes)
    if n == 0:
        return np.zeros((0, 0), dtype=np.float64)

    try:
        logger.info("Building %d×%d matrix via OSRM …", n, n)
        matrix = build_distance_matrix_osrm(villes)
        logger.info("OSRM matrix ready.")
        return matrix
    except Exception as exc:
        logger.warning("OSRM failed (%s) — falling back to geopy.", exc)

    logger.info("Building %d×%d matrix via geopy …", n, n)
    matrix = build_distance_matrix_geopy(villes)
    logger.info("Geopy matrix ready.")
    return matrix
