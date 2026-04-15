import axios  from 'axios';
import Trajet from '../models/Trajet.js';
import Ville  from '../models/Ville.js';

const OSRM_BASE = (process.env.OSRM_BASE_URL || 'http://router.project-osrm.org').replace(/\/$/, '');

/**
 * GET /api/chauffeur/my-route
 * Returns the latest trajet that contains a route assigned to the logged-in chauffeur.
 * Populates stop details (nom, lat, lng, aidType, demand, priority, timeWindow, …).
 */
export const handleGetMyRoute = async (req, res) => {
  try {
    const chauffeurId = req.userId;
    if (!chauffeurId) return res.status(401).json({ error: 'Non authentifié.' });

    // Find the most recent trajet that has at least one route for this chauffeur
    const trajet = await Trajet.findOne(
      { 'routes.chauffeur_id': chauffeurId },
      null,
      { sort: { createdAt: -1 } }
    ).lean();

    if (!trajet) {
      return res.status(404).json({ error: 'Aucune mission assignée.' });
    }

    // Extract this chauffeur's routes
    const myRoutes = trajet.routes.filter((r) => r.chauffeur_id === chauffeurId);

    // Collect all stop IDs (villages + depots) needed
    const allStopIds = [...new Set(myRoutes.flatMap((r) => r.stops.map(String)))];
    const villesDocs = await Ville.find({ _id: { $in: allStopIds } }).lean();
    const villeMap   = Object.fromEntries(villesDocs.map((v) => [v._id.toString(), v]));

    // Enrich routes with stop details
    const enriched = myRoutes.map((route) => {
      const depotId = route.depot?.toString();
      return {
        ...route,
        stops_detail: route.stops.map((id) => {
          const sid = id.toString();
          const isThisDepot = sid === depotId;
          const v = villeMap[sid];
          return v ? {
            id:              v._id.toString(),
            nom:             v.nom,
            lat:             v.location.coordinates[1],
            lng:             v.location.coordinates[0],
            aidType:         v.aidType        ?? 'general',
            demand:          v.demand         ?? 0,
            demands:         v.demands        ?? null,
            priority:        v.priority       ?? 5,
            accessibility:   v.accessibility  ?? 1.0,
            destructionLevel: v.destructionLevel ?? 0,
            isDepot:         isThisDepot,
            timeWindow:      v.timeWindow     ?? { open: 0, close: 1440 },
          } : { id: sid, nom: '?', isDepot: isThisDepot };
        }),
      };
    });

    return res.json({
      trajet_id:         trajet._id,
      created_at:        trajet.createdAt,
      solver_status:     trajet.solver_status,
      total_distance_km: trajet.total_distance_km,
      routes:            enriched,
    });
  } catch (err) {
    console.error('[chauffeurController]', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// ── GET /api/chauffeur/directions?trajet_id=X&vehicle_id=Y ────────────────────
// Returns OSRM turn-by-turn directions for the route (legs between stops).
export const handleGetDirections = async (req, res) => {
  try {
    const { trajet_id, vehicle_id } = req.query;
    if (!trajet_id || !vehicle_id) {
      return res.status(400).json({ error: 'trajet_id et vehicle_id requis.' });
    }

    const trajet = await Trajet.findById(trajet_id).lean();
    if (!trajet) return res.status(404).json({ error: 'Mission introuvable.' });

    const route = trajet.routes.find((r) => r.vehicle_id === vehicle_id);
    if (!route)  return res.status(404).json({ error: 'Véhicule introuvable.' });

    // Authorization: chauffeur can only access own route
    const isDriverOnly = req.roles?.includes('chauffeur') && !req.roles?.includes('admin');
    if (isDriverOnly && route.chauffeur_id !== req.userId) {
      return res.status(403).json({ error: 'Accès refusé.' });
    }

    // Fetch ville coordinates for each stop
    const stopIds  = route.stops.map(String);
    const villes   = await Ville.find({ _id: { $in: stopIds } }, 'nom location isDepot').lean();
    const villeMap = Object.fromEntries(villes.map((v) => [v._id.toString(), v]));

    const waypoints = stopIds
      .map((id) => {
        const v = villeMap[id];
        if (!v?.location?.coordinates) return null;
        return { id, nom: v.nom, isDepot: v.isDepot ?? false,
                 lng: v.location.coordinates[0], lat: v.location.coordinates[1] };
      })
      .filter(Boolean);

    if (waypoints.length < 2) {
      return res.status(400).json({ error: 'Pas assez de waypoints pour calculer un itinéraire.' });
    }

    // Helicopters: no road routing
    if (route.vehicle_type === 'helicoptere') {
      return res.json({
        mode: 'aerial',
        total_distance_m: Math.round((route.distance_km ?? 0) * 1000),
        total_duration_s: Math.round((route.duration_min ?? 0) * 60),
        legs: waypoints.slice(0, -1).map((wp, i) => ({
          from: { id: wp.id, nom: wp.nom },
          to:   { id: waypoints[i + 1].id, nom: waypoints[i + 1].nom },
          steps: [{ type: 'aerial', name: 'Vol direct', distance_m: 0, duration_s: 0 }],
        })),
      });
    }

    // Call OSRM with steps
    const coordsStr = waypoints.map((w) => `${w.lng},${w.lat}`).join(';');
    const url = `${OSRM_BASE}/route/v1/driving/${coordsStr}`;

    let osrmData;
    try {
      const { data } = await axios.get(url, {
        params: { steps: true, overview: 'full', geometries: 'geojson', annotations: false },
        timeout: 15000,
      });
      if (data.code !== 'Ok' || !data.routes?.length) throw new Error('OSRM: no route');
      osrmData = data.routes[0];
    } catch (e) {
      return res.status(502).json({ error: `Impossible de contacter OSRM : ${e.message}` });
    }

    // Build structured legs
    const legs = osrmData.legs.map((leg, i) => ({
      from: { id: waypoints[i].id,     nom: waypoints[i].nom,     isDepot: waypoints[i].isDepot },
      to:   { id: waypoints[i+1].id,   nom: waypoints[i+1].nom,   isDepot: waypoints[i+1].isDepot },
      distance_m: Math.round(leg.distance),
      duration_s: Math.round(leg.duration),
      steps: leg.steps.map((step) => ({
        type:      step.maneuver?.type     ?? 'notification',
        modifier:  step.maneuver?.modifier ?? '',
        name:      step.name || '',
        distance_m: Math.round(step.distance),
        duration_s: Math.round(step.duration),
        location:  step.maneuver?.location ?? null,   // [lng, lat]
      })),
    }));

    return res.json({
      mode: 'road',
      total_distance_m: Math.round(osrmData.distance),
      total_duration_s: Math.round(osrmData.duration),
      geometry: osrmData.geometry,   // GeoJSON LineString [lng,lat]
      legs,
    });
  } catch (err) {
    console.error('[chauffeurController] directions', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};
