"""
MDVRPTW-HF Solver — Google OR-Tools

Objective:  min Z = W1 * ΣΣ c_ijk * x_ijk  +  W2 * ΣΣ P_i * T^k_i
             where T^k_i = max(0, arrival_i^k - b_i)  (tardiness)

Constraints:
  1. Flux:          Σ x_ijk = 1  (unique visit),  Σ x_ipk - Σ x_pjk = 0 (flow)
  2. Capacity:      Σ d_j * x_ijk ≤ Q_k
  3. Time Windows:  a_i ≤ T^k_i ≤ b_i  (hard lower / soft upper via penalty)
  4. Shifts:        A_k ≤ departure ≤ return ≤ B_k
  5. Accessibility: x_ijk = 0 if R_ij < min_acc(k)  (BIG-M blocking)
"""
import logging
import math
import time

import numpy as np
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

from .distance_matrix import build_distance_matrix, build_geodesic_matrix, get_road_geometry
from .models import RouteResult, SolveRequest, SolveResponse, SolverStatus, VehicleType

logger = logging.getLogger(__name__)

# OR-Tools integer scaling  (1 unit = 1 m = 0.001 km)
DIST_SCALE = 1_000
# Blocked arc: larger than any feasible route total
BIG_M = 999_999 * DIST_SCALE
BIG_T = 999_999          # blocked arc travel-time (minutes)

# Vehicle capabilities
SPEED_KMH = {
    VehicleType.CAMION:        60.0,
    VehicleType.QUATRE_QUATRE: 45.0,
    VehicleType.HELICOPTERE:   120.0,
}
# Minimum arc accessibility per vehicle type  (R_ijk threshold)
MIN_ACC = {
    VehicleType.CAMION:        0.6,   # paved roads only
    VehicleType.QUATRE_QUATRE: 0.3,   # rough tracks
    VehicleType.HELICOPTERE:   0.0,   # ignores terrain
}


def _build_vehicle_matrices(veh, ground_km: np.ndarray, air_km: np.ndarray,
                             arc_acc: np.ndarray):
    """Return (cost_int, time_int, speed_kmh) for one vehicle."""
    vtype = veh.vehicle_type
    speed = SPEED_KMH[vtype]
    min_acc = MIN_ACC[vtype]

    if vtype == VehicleType.HELICOPTERE:
        dist = air_km.copy()          # straight-line always
    else:
        dist = ground_km.copy()
        dist[arc_acc < min_acc] = BIG_M / DIST_SCALE   # block inaccessible arcs

    cost = np.round(dist * DIST_SCALE).astype(int)
    np.fill_diagonal(cost, 0)

    time_m = np.round(dist / speed * 60).astype(int)
    time_m[cost >= BIG_M] = BIG_T
    np.fill_diagonal(time_m, 0)

    return cost, time_m, speed


def _assign_stops_to_vehicles(manager, routing, n, num_v, starts, depot_set,
                               villes, ground_km, speeds):
    """
    Prevent route crossings and force balanced vehicle usage.

    STRATEGY
    --------
    For both single-depot and multi-depot cases we hard-assign every stop to
    exactly one vehicle using road-network clustering.  This prevents two
    vehicles from sharing the same road corridor.

    Single depot — savings-based clustering (Clarke-Wright)
        Savings S(i,j) = d(depot,i) + d(depot,j) - d(i,j).
        High savings → i and j lie on the same road corridor from the depot.
        We merge stops greedily by savings (Union-Find) until we have exactly
        num_v clusters, then balance cluster sizes with LPT before assigning.

    Multiple depots — road-distance LPT
        Each stop goes to the vehicle whose depot is nearest on the road
        network.  LPT balances load so no vehicle finishes much later than
        others.
    """
    non_depot = [vi for vi in range(n) if vi not in depot_set]
    if not non_depot or num_v <= 1:
        return

    # ── Helper: hard-assign a {node: vehicle_k} dict ────────────────────────
    def _enforce(assignments):
        counts = [sum(1 for k2 in assignments.values() if k2 == k) for k in range(num_v)]
        logger.info("  Assignment: %s", [f"v{k}:{counts[k]}stops" for k in range(num_v)])
        for vi, k in assignments.items():
            excluded = [j for j in range(num_v) if j != k]
            if excluded:
                routing.VehicleVar(manager.NodeToIndex(vi)).RemoveValues(excluded)

    if len(set(starts)) == 1:
        # ── Single depot: savings-based road-corridor clustering ─────────────
        depot_node = starts[0]

        # Compute Clarke-Wright savings for every pair of non-depot stops.
        # S(i,j) high → i and j are collinear with the depot (same corridor).
        savings_list = []
        for i in range(len(non_depot)):
            for j in range(i + 1, len(non_depot)):
                a, b = non_depot[i], non_depot[j]
                s = (float(ground_km[depot_node][a])
                     + float(ground_km[depot_node][b])
                     - float(ground_km[a][b]))
                savings_list.append((s, a, b))
        savings_list.sort(reverse=True)

        # Union-Find: merge pairs with highest savings until we have num_v clusters
        parent = {v: v for v in non_depot}
        rnk    = {v: 0 for v in non_depot}

        def _find(x):
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        def _union(x, y):
            rx, ry = _find(x), _find(y)
            if rx == ry:
                return False
            if rnk[rx] < rnk[ry]:
                rx, ry = ry, rx
            parent[ry] = rx
            if rnk[rx] == rnk[ry]:
                rnk[rx] += 1
            return True

        num_clusters = len(non_depot)
        for s, a, b in savings_list:
            if num_clusters <= num_v:
                break
            if _union(a, b):
                num_clusters -= 1

        # Build clusters: root → [stop nodes]
        cluster_map = {}
        for v in non_depot:
            cluster_map.setdefault(_find(v), []).append(v)
        clusters = list(cluster_map.values())

        # LPT: assign the largest cluster to the vehicle with the least load
        clusters.sort(key=len, reverse=True)
        vehicle_time = [0.0] * num_v
        assignments  = {}
        for cluster in clusters:
            k = min(range(num_v), key=lambda k: vehicle_time[k])
            for vi in cluster:
                assignments[vi] = k
            est = sum(
                float(ground_km[depot_node][vi]) / speeds[k] * 60
                for vi in cluster
            )
            vehicle_time[k] += est

        logger.info("  Savings-cluster (single-depot) | est finish: %s",
                    [f"v{k}:{vehicle_time[k]:.0f}min" for k in range(num_v)])
        _enforce(assignments)
        return

    # ── Multi-depot: road-distance LPT assignment ────────────────────────────
    vehicle_time = [0.0] * num_v
    sorted_stops = sorted(
        non_depot,
        key=lambda vi: min(ground_km[starts[k]][vi] / speeds[k] * 60
                           for k in range(num_v)),
        reverse=True,
    )
    assignments = {}
    for vi in sorted_stops:
        k = min(
            range(num_v),
            key=lambda k: vehicle_time[k] + ground_km[starts[k]][vi] / speeds[k] * 60,
        )
        assignments[vi] = k
        vehicle_time[k] += ground_km[starts[k]][vi] / speeds[k] * 60

    logger.info("  Road-LPT (multi-depot) | est finish: %s",
                [f"v{k}:{vehicle_time[k]:.0f}min" for k in range(num_v)])
    _enforce(assignments)


def solve_mdvrptw(request: SolveRequest) -> SolveResponse:
    t0 = time.time()

    villes   = request.villes
    vehicles = request.vehicles
    n        = len(villes)
    num_v    = len(vehicles)

    id_to_idx = {v.id: i for i, v in enumerate(villes)}
    idx_to_id = {i: v.id for i, v in enumerate(villes)}

    depot_ids = request.get_depot_ids()

    # ── Depot assignment (round-robin if no per-vehicle depot) ───────────────
    starts, ends = [], []
    for k, veh in enumerate(vehicles):
        did  = veh.depot_id if (veh.depot_id and veh.depot_id in id_to_idx) \
               else depot_ids[k % len(depot_ids)]
        idx  = id_to_idx.get(did, 0)
        starts.append(idx)
        ends.append(idx)

    depot_set = set(starts)

    # ── Distance / time matrices ─────────────────────────────────────────────
    logger.info("Building distance matrices (%d nodes)…", n)
    ground_km = build_distance_matrix(villes)    # road (OSRM → geopy fallback)
    air_km    = build_geodesic_matrix(villes)    # straight-line for helicopters

    # Arc accessibility: R_ij = min(R_i, R_j)
    acc     = np.array([v.accessibility for v in villes], dtype=float)
    arc_acc = np.minimum(acc[:, None], acc[None, :])

    v_cost, v_time, v_speed = [], [], []
    for veh in vehicles:
        c, t, s = _build_vehicle_matrices(veh, ground_km, air_km, arc_acc)
        v_cost.append(c)
        v_time.append(t)
        v_speed.append(s)

    # ── Apply blocked arcs (ground vehicles only — helicopters fly over) ─────
    if request.blocked_arcs:
        logger.info("Applying %d blocked arc(s) …", len(request.blocked_arcs))
        for arc in request.blocked_arcs:
            fi = id_to_idx.get(arc.from_id)
            ti = id_to_idx.get(arc.to_id)
            if fi is None or ti is None:
                logger.warning("Blocked arc skipped — unknown ids: %s → %s", arc.from_id, arc.to_id)
                continue
            for k, veh in enumerate(vehicles):
                if veh.vehicle_type == VehicleType.HELICOPTERE:
                    continue  # helicopters fly over blocked roads
                v_cost[k][fi][ti] = BIG_M
                v_time[k][fi][ti] = BIG_T
                if arc.bidirectional:
                    v_cost[k][ti][fi] = BIG_M
                    v_time[k][ti][fi] = BIG_T

    # ── Routing model ────────────────────────────────────────────────────────
    manager = pywrapcp.RoutingIndexManager(n, num_v, starts, ends)
    routing = pywrapcp.RoutingModel(manager)

    def make_cb(mat):
        def cb(fi, ti):
            return int(mat[manager.IndexToNode(fi)][manager.IndexToNode(ti)])
        return cb

    cost_cb_idx, time_cb_idx = [], []
    for k in range(num_v):
        ci = routing.RegisterTransitCallback(make_cb(v_cost[k]))
        ti = routing.RegisterTransitCallback(make_cb(v_time[k]))
        cost_cb_idx.append(ci)
        time_cb_idx.append(ti)
        routing.SetArcCostEvaluatorOfVehicle(ci, k)

    # ── Constraint 2: Capacity  ΣΣ d_j * x_ijk ≤ Q_k ───────────────────────
    demands = [int(v.demand) for v in villes]

    def demand_cb(fi):
        return demands[manager.IndexToNode(fi)]

    dcb = routing.RegisterUnaryTransitCallback(demand_cb)
    routing.AddDimensionWithVehicleCapacity(
        dcb, 0, [v.capacity for v in vehicles], True, "Capacity"
    )

    # ── Constraint 3+4: Time windows  [a_i, b_i]  &  Shifts [A_k, B_k] ─────
    MAX_TIME = 1440 + 300
    routing.AddDimensionWithVehicleTransits(
        time_cb_idx,
        120,        # slack_max: up to 2 h waiting at a stop
        MAX_TIME,
        False,      # fix_start_cumul_to_zero = False → shifts applied below
        "Time",
    )
    time_dim = routing.GetDimensionOrDie("Time")

    # Vehicle shift bounds
    for k, veh in enumerate(vehicles):
        time_dim.CumulVar(routing.Start(k)).SetMin(veh.shift_start)
        time_dim.CumulVar(routing.Start(k)).SetMax(veh.shift_end)
        time_dim.CumulVar(routing.End(k)).SetMax(veh.shift_end)

    # ── Constraint W3: Makespan — penalise the global time span ─────────────
    # SetGlobalSpanCostCoefficient adds  coeff × (max_finish − min_start)
    # to the objective.  coeff in same units as arc costs (DIST_SCALE m/km).
    # w3 = "equivalent km per minute of makespan" → coeff = w3 × DIST_SCALE.
    makespan_coeff = max(1, int(request.w3 * DIST_SCALE))
    time_dim.SetGlobalSpanCostCoefficient(makespan_coeff)
    logger.info("Makespan coeff = %d  (w3=%.1f → 1 min = %.0f m cost)",
                makespan_coeff, request.w3, makespan_coeff)

    # Per-node time windows
    # Hard lower bound  a_i   — vehicle cannot arrive before opening
    # Soft upper bound  b_i   — tardiness penalised by W2 * P_i per minute late
    tardiness_scale = max(1, int(request.w2 / request.w1 * 100))

    for v in villes:
        vi = id_to_idx[v.id]
        ni = manager.NodeToIndex(vi)
        tw = request.time_windows.get(v.id)
        a_i = int(tw[0]) if tw else 0
        b_i = int(tw[1]) if tw else MAX_TIME

        time_dim.CumulVar(ni).SetMin(a_i)
        coeff = int(request.w2 * v.priority * tardiness_scale)
        time_dim.SetCumulVarSoftUpperBound(ni, b_i, coeff)

    # ── Constraint 5: Accessibility handled by BIG-M arc costs ──────────────
    # (arcs with R_ij < min_acc(k) already set to BIG_M above)

    # ── Disjunctions: optional node dropping with priority-based penalty ─────
    for v in villes:
        vi = id_to_idx[v.id]
        if vi in depot_set:
            continue
        ni = manager.NodeToIndex(vi)
        drop = int(request.w2 * v.priority * max(v.demand, 10) * DIST_SCALE)
        routing.AddDisjunction([ni], drop)

    # ── Vehicle assignment — prevent crossing routes, force balanced usage ────
    # Called AFTER AddDisjunction so -1 (unvisited) stays valid in VehicleVar.
    _assign_stops_to_vehicles(
        manager, routing, n, num_v, starts, depot_set,
        villes, ground_km, v_speed,
    )

    # ── Search parameters ────────────────────────────────────────────────────
    params = pywrapcp.DefaultRoutingSearchParameters()
    # Clarke-Wright SAVINGS: the canonical anti-crossing-route algorithm.
    # It merges routes greedily by savings = d(depot,A) + d(B,depot) − d(A,B).
    # Stops that are collinear from the depot are merged onto one vehicle.
    # Stops in genuinely different directions stay on separate vehicles.
    # This is the gold-standard first solution for VRP with multiple vehicles.
    params.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.SAVINGS
    )
    params.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    params.time_limit.seconds = request.time_limit_seconds
    params.log_search = False

    logger.info("Solving: %d nodes, %d vehicles, limit=%ds …", n, num_v, request.time_limit_seconds)
    solution = routing.SolveWithParameters(params)
    comp_ms  = int((time.time() - t0) * 1000)

    # OR-Tools 9.x: status constants moved — use integer values directly
    # 0=NOT_SOLVED 1=SUCCESS 2=FAIL 3=FAIL_TIMEOUT 4=INVALID 6=PARTIAL_SUCCESS
    status_map = {
        1: SolverStatus.OPTIMAL,    # ROUTING_SUCCESS
        2: SolverStatus.INFEASIBLE, # ROUTING_FAIL
        3: SolverStatus.FEASIBLE,   # ROUTING_FAIL_TIMEOUT
        4: SolverStatus.ERROR,      # ROUTING_INVALID
        5: SolverStatus.INFEASIBLE, # ROUTING_INFEASIBLE
        6: SolverStatus.FEASIBLE,   # ROUTING_PARTIAL_SUCCESS
    }
    solver_status = status_map.get(routing.status(), SolverStatus.FEASIBLE)

    if solution is None:
        return SolveResponse(
            status="error", routes=[], total_distance_km=0.0,
            objective_score=0.0, solver_status=SolverStatus.INFEASIBLE,
            error="Aucune solution trouvée.",
            computation_time_ms=comp_ms,
        )

    # ── Extract routes ────────────────────────────────────────────────────────
    routes_out  = []
    total_dist  = 0.0
    total_score = 0.0

    for k, veh in enumerate(vehicles):
        base_km = air_km if veh.vehicle_type == VehicleType.HELICOPTERE else ground_km

        index    = routing.Start(k)
        stops    = []
        waypoints = []          # (lat, lng) ordered stop list for road geometry
        r_dist   = r_demand = r_tardiness = 0.0

        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            stops.append(idx_to_id[node])
            vil = villes[node]
            waypoints.append((vil.lat, vil.lng))

            nxt      = solution.Value(routing.NextVar(index))
            nxt_node = manager.IndexToNode(nxt)
            arc_d    = float(base_km[node][nxt_node])
            if arc_d < BIG_M / DIST_SCALE:
                r_dist += arc_d

            if node not in depot_set:
                r_demand += demands[node]
                tw = request.time_windows.get(idx_to_id[node])
                if tw:
                    arr = solution.Value(time_dim.CumulVar(index))
                    r_tardiness += vil.priority * max(0, arr - int(tw[1]))

            index = nxt

        # Final depot stop
        node = manager.IndexToNode(index)
        stops.append(idx_to_id[node])
        waypoints.append((villes[node].lat, villes[node].lng))

        # ── Post-process: nearest-neighbour reorder of non-depot stops ────────
        # OR-Tools SAVINGS merges trips by savings value, not road proximity, so
        # the extracted stop sequence can have stops in a counter-intuitive order
        # (e.g. a far stop before a near stop that lies on the same road).
        # We re-sort the non-depot stops greedily from the start depot so the
        # numbered stops the driver sees always follow the road in natural order.
        # Depot bookends (first and last element) stay fixed.
        if len(stops) > 3:
            start_node = starts[k]
            # Build tuples (node_idx, stop_id, waypoint) for non-depot stops
            nd_items = [
                (id_to_idx[sid], sid, wp)
                for sid, wp in zip(stops[1:-1], waypoints[1:-1])
            ]
            # Greedy nearest-neighbour from start depot
            reordered, remaining, cur = [], list(nd_items), start_node
            while remaining:
                nearest = min(remaining, key=lambda item: float(base_km[cur][item[0]]))
                reordered.append(nearest)
                cur = nearest[0]
                remaining.remove(nearest)
            stops     = [stops[0]]     + [it[1] for it in reordered] + [stops[-1]]
            waypoints = [waypoints[0]] + [it[2] for it in reordered] + [waypoints[-1]]
            # Recompute r_dist with new stop order
            r_dist = 0.0
            for a, b in zip(stops[:-1], stops[1:]):
                arc_d = float(base_km[id_to_idx[a]][id_to_idx[b]])
                if arc_d < BIG_M / DIST_SCALE:
                    r_dist += arc_d

        # Real road geometry: OSRM for ground vehicles, straight line for helicopter
        if veh.vehicle_type == VehicleType.HELICOPTERE:
            coords = [[lat, lng] for lat, lng in waypoints]
        else:
            logger.info("Fetching road geometry for vehicle %s (%d waypoints)…", veh.id, len(waypoints))
            coords = get_road_geometry(waypoints)

        # Skip idle vehicles (only depot → depot)
        unique = [s for s in stops if s != idx_to_id[starts[k]]]
        if not unique:
            continue

        duration = r_dist / v_speed[k] * 60 if v_speed[k] else 0
        total_dist  += r_dist
        route_score  = request.w1 * r_dist + request.w2 * r_tardiness / 1_000
        total_score += route_score

        routes_out.append(RouteResult(
            vehicle_id=veh.id,
            vehicle_type=veh.vehicle_type.value,
            depot=idx_to_id[starts[k]],
            stops=stops,
            coords=coords,
            distance_km=round(r_dist, 2),
            duration_min=round(duration, 1),
            total_demand=int(r_demand),
            tardiness_penalty=round(r_tardiness / 1_000, 2),
        ))

    # Makespan = duration of the longest route (wall-clock time to finish all)
    makespan_min = max((r.duration_min for r in routes_out), default=0.0)
    logger.info("Done — %s | %.1f km | makespan=%.0f min | %d routes used/%d | %d ms",
                solver_status, total_dist, makespan_min, len(routes_out), num_v, comp_ms)

    return SolveResponse(
        status="success",
        routes=routes_out,
        total_distance_km=round(total_dist, 2),
        objective_score=round(total_score, 2),
        solver_status=solver_status,
        computation_time_ms=comp_ms,
        num_vehicles_used=len(routes_out),
        makespan_min=round(makespan_min, 1),
    )
