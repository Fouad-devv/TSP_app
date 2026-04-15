import BlockedRoute from '../models/BlockedRoute.js';

// GET /api/blocked-routes — list all (populated)
export const handleList = async (req, res) => {
  try {
    const routes = await BlockedRoute.find()
      .populate('from_ville', 'nom location accessibility')
      .populate('to_ville',   'nom location accessibility')
      .sort({ createdAt: -1 })
      .lean();

    // Shape coordinates for frontend
    const shaped = routes.map((r) => ({
      ...r,
      from_ville: r.from_ville ? {
        ...r.from_ville,
        lat: r.from_ville.location?.coordinates?.[1],
        lng: r.from_ville.location?.coordinates?.[0],
      } : null,
      to_ville: r.to_ville ? {
        ...r.to_ville,
        lat: r.to_ville.location?.coordinates?.[1],
        lng: r.to_ville.location?.coordinates?.[0],
      } : null,
    }));

    return res.json(shaped);
  } catch (err) {
    console.error('[blockedRoutes] list', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// POST /api/blocked-routes
export const handleCreate = async (req, res) => {
  try {
    const { from_ville, to_ville, reason = '', bidirectional = true } = req.body;
    if (!from_ville || !to_ville) {
      return res.status(400).json({ error: 'from_ville et to_ville requis.' });
    }
    if (from_ville === to_ville) {
      return res.status(400).json({ error: 'from_ville et to_ville doivent être différents.' });
    }

    const doc = await BlockedRoute.create({
      from_ville, to_ville, reason, bidirectional,
      createdBy: req.userId,
      createdByUsername: req.username,
    });

    const populated = await doc.populate([
      { path: 'from_ville', select: 'nom location' },
      { path: 'to_ville',   select: 'nom location' },
    ]);

    const result = populated.toObject();
    result.from_ville.lat = result.from_ville.location?.coordinates?.[1];
    result.from_ville.lng = result.from_ville.location?.coordinates?.[0];
    result.to_ville.lat   = result.to_ville.location?.coordinates?.[1];
    result.to_ville.lng   = result.to_ville.location?.coordinates?.[0];

    return res.status(201).json(result);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Cet axe est déjà bloqué.' });
    }
    console.error('[blockedRoutes] create', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// PATCH /api/blocked-routes/:id — toggle active / update reason
export const handleUpdate = async (req, res) => {
  try {
    const { active, reason, bidirectional } = req.body;
    const patch = {};
    if (active        !== undefined) patch.active        = active;
    if (reason        !== undefined) patch.reason        = reason;
    if (bidirectional !== undefined) patch.bidirectional = bidirectional;

    const doc = await BlockedRoute.findByIdAndUpdate(req.params.id, patch, { new: true })
      .populate('from_ville', 'nom location')
      .populate('to_ville',   'nom location');

    if (!doc) return res.status(404).json({ error: 'Route bloquée introuvable.' });
    return res.json(doc);
  } catch (err) {
    console.error('[blockedRoutes] update', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// DELETE /api/blocked-routes/:id
export const handleDelete = async (req, res) => {
  try {
    const doc = await BlockedRoute.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Route bloquée introuvable.' });
    return res.json({ message: 'Supprimé.' });
  } catch (err) {
    console.error('[blockedRoutes] delete', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};
