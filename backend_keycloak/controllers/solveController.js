import mongoose from 'mongoose';
import Ville from '../models/Ville.js';
import Trajet from '../models/Trajet.js';
import UserLog from '../models/UserLog.js';
import BlockedRoute from '../models/BlockedRoute.js';
import Vehicle from '../models/Vehicle.js';
import { callSolver } from '../services/orToolsProxy.js';

export const handleSolve = async (req, res) => {
  const {
    depot_ids,
    ville_ids,
    vehicles,
    time_windows = {},
    w1 = 1.0,
    w2 = 10.0,
    time_limit_seconds = 30,
  } = req.body;

  try {
    if (!vehicles?.length) {
      return res.status(400).json({ error: 'Au moins un véhicule requis.' });
    }

    // 1. Fetch requested villes from MongoDB
    const query = ville_ids?.length ? { _id: { $in: ville_ids } } : {};
    const villesDocs = await Ville.find(query).lean();

    if (villesDocs.length < 2) {
      return res.status(400).json({ error: 'Au moins 2 villes requises.' });
    }

    // 2. Build villes payload — includes all model fields for the solver
    const villesPayload = villesDocs.map((v) => ({
      id:            v._id.toString(),
      nom:           v.nom,
      lat:           v.location.coordinates[1],
      lng:           v.location.coordinates[0],
      priority:      v.priority   ?? 5,
      demand:        v.demand     ?? 0,
      accessibility: v.accessibility ?? 1.0,
      aid_type:      v.aidType    ?? 'general',
    }));

    // 3. Time windows — DB value overridable per request
    const twPayload = {};
    villesDocs.forEach((v) => {
      const id = v._id.toString();
      twPayload[id] = time_windows[id] ?? [v.timeWindow.open, v.timeWindow.close];
    });

    // 4. Resolve depots
    const resolvedDepotIds = depot_ids?.length
      ? depot_ids
      : villesDocs.filter((v) => v.isDepot).map((v) => v._id.toString());

    if (!resolvedDepotIds.length) {
      return res.status(400).json({ error: 'Aucun dépôt spécifié ou trouvé.' });
    }

    // 5b. Fetch active blocked routes from DB
    const blockedDocs = await BlockedRoute.find({ active: true }).lean();
    const blockedArcs = blockedDocs.map((b) => ({
      from_id:       b.from_ville.toString(),
      to_id:         b.to_ville.toString(),
      bidirectional: b.bidirectional ?? true,
    }));

    const payload = {
      villes:       villesPayload,
      vehicles,
      depot_ids:    resolvedDepotIds,
      time_windows: twPayload,
      w1,
      w2,
      time_limit_seconds,
      blocked_arcs: blockedArcs,
    };

    // 5. Call Python solver
    console.log('[solveController] nodes=%d vehicles=%d', villesPayload.length, vehicles.length);
    const solverResult = await callSolver(payload);
    console.log('[solveController] status=%s error=%s', solverResult.status, solverResult.error);

    if (solverResult.status === 'error') {
      const detail = Array.isArray(solverResult.error)
        ? JSON.stringify(solverResult.error)
        : solverResult.error;
      return res.status(422).json({
        error: 'Le solveur n\'a pas trouvé de solution.',
        detail,
        solver_status: solverResult.solver_status,
      });
    }

    // 6. Build vehicle→chauffeur lookup from request
    const chauffeurMap = {};
    (vehicles || []).forEach((v) => {
      if (v.chauffeur_id) chauffeurMap[v.id] = { id: v.chauffeur_id, username: v.chauffeur_username || '' };
    });

    // 7. Save result to MongoDB
    const trajet = await Trajet.create({
      depot:  resolvedDepotIds[0],
      routes: solverResult.routes.map((r) => ({
        vehicle_id:         r.vehicle_id,
        vehicle_type:       r.vehicle_type,
        chauffeur_id:       chauffeurMap[r.vehicle_id]?.id       || null,
        chauffeur_username: chauffeurMap[r.vehicle_id]?.username || null,
        depot:              r.depot,
        stops:              r.stops,
        coords:             r.coords,
        distance_km:        r.distance_km,
        duration_min:       r.duration_min,
        total_demand:       r.total_demand,
        tardiness_penalty:  r.tardiness_penalty,
      })),
      total_distance_km:  solverResult.total_distance_km,
      objective_score:    solverResult.objective_score,
      solver_status:      solverResult.solver_status,
      weights:            { w1, w2 },
      num_vehicles:       solverResult.num_vehicles_used,
      computation_time_ms: solverResult.computation_time_ms,
      triggeredBy:         req.userId,
      triggeredByUsername: req.username,
    });

    // 7. Mark deployed vehicles as en_mission
    const deployedVehicleIds = trajet.routes
      .map((r) => r.vehicle_id)
      .filter((id) => id && mongoose.isValidObjectId(id));
    if (deployedVehicleIds.length) {
      await Vehicle.updateMany(
        { _id: { $in: deployedVehicleIds } },
        { status: 'en_mission' }
      );
      console.log('[solveController] vehicles set en_mission:', deployedVehicleIds.length);
    }

    // 8. Audit log
    await UserLog.findOneAndUpdate(
      { keycloak_id: req.userId },
      {
        $set: {
          username:  req.username,
          email:     req.email,
          role:      req.roles?.includes('admin') ? 'admin' : 'analyst',
          lastLogin: new Date(),
        },
        $push: {
          logs: {
            action: 'SOLVE_TRIGGERED',
            metadata: {
              trajet_id:         trajet._id,
              num_vehicles:      solverResult.num_vehicles_used,
              total_distance_km: solverResult.total_distance_km,
            },
          },
        },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      trajet_id: trajet._id,
      ...solverResult,
      villes: villesDocs,
    });
  } catch (err) {
    console.error('[solveController]', err);
    return res.status(500).json({ error: 'Erreur serveur lors de l\'optimisation.' });
  }
};
