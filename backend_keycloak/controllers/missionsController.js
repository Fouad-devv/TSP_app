import mongoose from 'mongoose';
import Trajet from '../models/Trajet.js';
import Ville  from '../models/Ville.js';
import Vehicle from '../models/Vehicle.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Release a vehicle back to disponible if vehicle_id is a valid ObjectId */
async function releaseVehicle(vehicleId) {
  if (!vehicleId || !mongoose.isValidObjectId(vehicleId)) return;
  await Vehicle.findByIdAndUpdate(vehicleId, { status: 'disponible' });
}

function deriveMissionStatus(routes) {
  if (!routes?.length) return 'planifiee';
  const statuses = routes.map((r) => r.mission_status ?? 'planifiee');
  if (statuses.every((s) => s === 'terminee'))   return 'terminee';
  if (statuses.some((s) => s !== 'planifiee'))    return 'en_cours';
  return 'planifiee';
}

function routeProgress(route) {
  const totalStops = Math.max((route.stops?.length ?? 0) - 2, 0); // exclude depot x2
  const done       = route.completed_stops?.length ?? 0;
  return { done, total: totalStops, pct: totalStops > 0 ? Math.round((done / totalStops) * 100) : 0 };
}

function enrichTrajet(t) {
  const routes = (t.routes ?? []).map((r) => ({
    ...r,
    progress: routeProgress(r),
  }));
  const totalStops = routes.reduce((s, r) => s + r.progress.total, 0);
  const doneStops  = routes.reduce((s, r) => s + r.progress.done,  0);
  return {
    ...t,
    routes,
    derived_status: deriveMissionStatus(t.routes),
    global_progress: {
      done:  doneStops,
      total: totalStops,
      pct:   totalStops > 0 ? Math.round((doneStops / totalStops) * 100) : 0,
    },
  };
}

// ── Controllers ───────────────────────────────────────────────────────────────

// GET /api/missions  — admin: all trajets
export const handleListMissions = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip     = (Number(page) - 1) * Number(limit);

    const filter = {};
    if (status) filter['routes.mission_status'] = status;

    const [docs, total] = await Promise.all([
      Trajet.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      Trajet.countDocuments(filter),
    ]);

    return res.json({
      data:       docs.map(enrichTrajet),
      total,
      page:       Number(page),
      totalPages: Math.ceil(total / Number(limit)),
    });
  } catch (err) {
    console.error('[missions] list', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// GET /api/missions/:id
export const handleGetMission = async (req, res) => {
  try {
    const doc = await Trajet.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Mission introuvable.' });

    // Populate stop names for detail view
    const allStopIds = [...new Set(doc.routes.flatMap((r) => r.stops.map(String)))];
    const villes     = await Ville.find({ _id: { $in: allStopIds } }, 'nom aidType demand demands').lean();
    const villeMap   = Object.fromEntries(villes.map((v) => [v._id.toString(), v]));

    const enriched = enrichTrajet(doc);
    enriched.routes = enriched.routes.map((r) => {
      const depotId = r.depot?.toString();
      return {
        ...r,
        stops_detail: r.stops.map((id) => {
          const sid = id.toString();
          const v = villeMap[sid];
          return v
            ? { ...v, _id: v._id.toString(), isDepot: sid === depotId }
            : { _id: sid, nom: '?', isDepot: sid === depotId };
        }),
      };
    });

    return res.json(enriched);
  } catch (err) {
    console.error('[missions] get', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PATCH /api/missions/:id/routes/:vehicleId/status
// Body: { mission_status: 'en_cours' | 'terminee' | 'planifiee' }
export const handleUpdateRouteStatus = async (req, res) => {
  try {
    const { id, vehicleId } = req.params;
    const { mission_status } = req.body;

    const allowed = ['planifiee', 'en_cours', 'terminee'];
    if (!allowed.includes(mission_status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }

    const trajet = await Trajet.findById(id);
    if (!trajet) return res.status(404).json({ error: 'Mission introuvable.' });

    const route = trajet.routes.find((r) => r.vehicle_id === vehicleId);
    if (!route)  return res.status(404).json({ error: 'Véhicule introuvable dans cette mission.' });

    // Chauffeurs can only update their own route
    const isChauffeur = req.roles?.includes('chauffeur') && !req.roles?.includes('admin');
    if (isChauffeur && route.chauffeur_id !== req.userId) {
      return res.status(403).json({ error: 'Accès refusé.' });
    }

    const wasTerminee = route.mission_status === 'terminee';
    route.mission_status = mission_status;
    if (mission_status === 'en_cours'  && !route.started_at)   route.started_at   = new Date();
    if (mission_status === 'terminee'  && !route.completed_at) route.completed_at  = new Date();

    await trajet.save();

    // Release vehicle when newly marked terminee
    if (mission_status === 'terminee' && !wasTerminee) {
      await releaseVehicle(route.vehicle_id);
    }

    return res.json({ message: 'Statut mis à jour.', mission_status });
  } catch (err) {
    console.error('[missions] updateStatus', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PATCH /api/missions/:id/routes/:vehicleId/stops
// Body: { completed_stops: ['stopId1', 'stopId2', …] }
export const handleUpdateCompletedStops = async (req, res) => {
  try {
    const { id, vehicleId }  = req.params;
    const { completed_stops } = req.body;

    const trajet = await Trajet.findById(id);
    if (!trajet) return res.status(404).json({ error: 'Mission introuvable.' });

    const route = trajet.routes.find((r) => r.vehicle_id === vehicleId);
    if (!route)  return res.status(404).json({ error: 'Véhicule introuvable.' });

    const isChauffeur = req.roles?.includes('chauffeur') && !req.roles?.includes('admin');
    if (isChauffeur && route.chauffeur_id !== req.userId) {
      return res.status(403).json({ error: 'Accès refusé.' });
    }

    route.completed_stops = completed_stops ?? [];

    // Auto-advance status
    const totalStops = Math.max((route.stops?.length ?? 0) - 2, 0);
    const wasTerminee = route.mission_status === 'terminee';

    if (route.completed_stops.length > 0 && route.mission_status === 'planifiee') {
      route.mission_status = 'en_cours';
      if (!route.started_at) route.started_at = new Date();
    }
    const autoTerminee = totalStops > 0 && route.completed_stops.length >= totalStops;
    if (autoTerminee) {
      route.mission_status = 'terminee';
      if (!route.completed_at) route.completed_at = new Date();
    }

    await trajet.save();

    // Release vehicle when newly auto-completed
    if (autoTerminee && !wasTerminee) {
      await releaseVehicle(route.vehicle_id);
    }

    return res.json({ message: 'Avancement mis à jour.', completed_stops: route.completed_stops });
  } catch (err) {
    console.error('[missions] updateStops', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};
