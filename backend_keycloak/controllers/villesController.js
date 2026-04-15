import Ville from '../models/Ville.js';
import UserLog from '../models/UserLog.js';

export const handleGetVilles = async (req, res) => {
  try {
    const { depot_only, region } = req.query;
    const filter = {};
    if (depot_only === 'true') filter.isDepot = true;
    if (region) {
      const escaped = region.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.region = new RegExp(escaped, 'i');
    }

    const villes = await Ville.find(filter).sort({ nom: 1 }).lean();
    return res.status(200).json(villes);
  } catch (err) {
    console.error('[villesController] getAll', err);
    return res.status(500).json({ error: 'Erreur lors de la récupération des villes.' });
  }
};

export const handleGetVilleById = async (req, res) => {
  try {
    const ville = await Ville.findById(req.params.id).lean();
    if (!ville) return res.status(404).json({ error: 'Ville introuvable.' });
    return res.status(200).json(ville);
  } catch (err) {
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

export const handleCreateVille = async (req, res) => {
  try {
    const {
      nom, region, lat, lng,
      demand, demands, priority, timeWindow, accessibility, population, isDepot,
      aidType, destructionLevel, requiresHelicopter,
    } = req.body;

    const exists = await Ville.findOne({ nom: { $regex: new RegExp(`^${nom}$`, 'i') } });
    if (exists) return res.status(409).json({ error: `La ville "${nom}" existe déjà.` });

    const ville = await Ville.create({
      nom, region,
      location: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
      demand, demands, priority, timeWindow, accessibility, population, isDepot,
      aidType, destructionLevel, requiresHelicopter,
    });

    await _log(req, 'VILLE_CREATED', { ville_id: ville._id, nom });
    return res.status(201).json(ville);
  } catch (err) {
    console.error('[villesController] create', err);
    return res.status(500).json({ error: 'Erreur lors de la création.' });
  }
};

export const handleUpdateVille = async (req, res) => {
  try {
    const { lat, lng, ...rest } = req.body;
    const update = { ...rest };
    if (lat !== undefined && lng !== undefined) {
      update.location = { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] };
    }

    const ville = await Ville.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!ville) return res.status(404).json({ error: 'Ville introuvable.' });

    await _log(req, 'VILLE_UPDATED', { ville_id: ville._id });
    return res.status(200).json(ville);
  } catch (err) {
    console.error('[villesController] update', err);
    return res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
};

export const handleDeleteVille = async (req, res) => {
  try {
    const ville = await Ville.findByIdAndDelete(req.params.id);
    if (!ville) return res.status(404).json({ error: 'Ville introuvable.' });

    await _log(req, 'VILLE_DELETED', { ville_id: req.params.id, nom: ville.nom });
    return res.status(200).json({ message: `Ville "${ville.nom}" supprimée.` });
  } catch (err) {
    console.error('[villesController] delete', err);
    return res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
};

/**
 * POST /api/villes/bulk-import
 * Body: {
 *   villes: [{ nom, region, lat, lng, demand, priority, accessibility,
 *              aidType, destructionLevel, population, isDepot,
 *              requiresHelicopter, timeWindow }],
 *   replace: boolean  — if true, delete all existing non-depot villes first
 * }
 * Skips rows that already exist by nom (case-insensitive).
 * Returns { inserted, skipped, errors }.
 */
export const handleBulkImport = async (req, res) => {
  try {
    const { villes: rows = [], replace = false } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'Le tableau "villes" est requis et ne peut pas être vide.' });
    }

    if (replace) {
      await Ville.deleteMany({ isDepot: { $ne: true } });
    }

    const results = { inserted: 0, skipped: 0, errors: [] };

    for (const row of rows) {
      const { nom, region, lat, lng, demand = 0, demands, priority = 5,
              accessibility = 1.0, aidType = 'general', destructionLevel = 0,
              population = 0, isDepot = false, requiresHelicopter = false,
              timeWindow } = row;

      if (!nom || lat == null || lng == null) {
        results.errors.push({ nom: nom ?? '?', reason: 'nom, lat ou lng manquant' });
        continue;
      }

      const exists = await Ville.exists({ nom: { $regex: new RegExp(`^${nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } });
      if (exists) { results.skipped++; continue; }

      try {
        await Ville.create({
          nom, region: region || 'Maroc',
          location: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          demand, demands, priority, accessibility, aidType, destructionLevel,
          population, isDepot, requiresHelicopter,
          timeWindow: timeWindow ?? { open: 0, close: 1440 },
        });
        results.inserted++;
      } catch (e) {
        results.errors.push({ nom, reason: e.message });
      }
    }

    await _log(req, 'BULK_IMPORT', { inserted: results.inserted, skipped: results.skipped });
    return res.status(200).json(results);
  } catch (err) {
    console.error('[villesController] bulkImport', err);
    return res.status(500).json({ error: 'Erreur lors de l\'import.' });
  }
};

async function _log(req, action, metadata) {
  await UserLog.findOneAndUpdate(
    { keycloak_id: req.userId },
    {
      $set: { username: req.username, email: req.email },
      $push: { logs: { action, metadata } },
    },
    { upsert: true }
  );
}
