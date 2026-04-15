import Vehicle from '../models/Vehicle.js';
import Ville   from '../models/Ville.js';

// Default capacities/shifts per type
const TYPE_DEFAULTS = {
  camion:      { capacity: 10000, shift_start: 360, shift_end: 1080 },
  '4x4':       { capacity: 4000,  shift_start: 360, shift_end: 1200 },
  helicoptere: { capacity: 2000,  shift_start: 480, shift_end: 960  },
};

// ── GET /api/vehicles?depot_id=X&status=disponible ────────────────────────────
export const getVehicles = async (req, res) => {
  try {
    const { depot_id, status } = req.query;
    const filter = {};
    if (depot_id) filter.depot_id = depot_id;
    if (status)   filter.status   = status;

    const vehicles = await Vehicle.find(filter)
      .populate('depot_id', 'nom region')
      .sort({ depot_id: 1, vehicle_type: 1, label: 1 })
      .lean();

    return res.json(vehicles);
  } catch (err) {
    console.error('[vehicleController] getVehicles', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// ── POST /api/vehicles ────────────────────────────────────────────────────────
export const createVehicle = async (req, res) => {
  try {
    const {
      label, vehicle_type, capacity, depot_id,
      chauffeur_id, chauffeur_username,
      shift_start, shift_end,
    } = req.body;

    if (!label || !vehicle_type || !depot_id) {
      return res.status(400).json({ error: 'label, vehicle_type et depot_id sont requis.' });
    }

    // Verify depot exists
    const depot = await Ville.findById(depot_id).lean();
    if (!depot || !depot.isDepot) {
      return res.status(400).json({ error: 'depot_id invalide — ce lieu n\'est pas un dépôt.' });
    }

    // Unique chauffeur-depot rule: chauffeur can only be in ONE depot
    if (chauffeur_id) {
      const conflict = await Vehicle.findOne({
        chauffeur_id,
        depot_id: { $ne: depot_id },
      }).populate('depot_id', 'nom').lean();
      if (conflict) {
        return res.status(400).json({
          error: `Ce chauffeur est déjà affecté au dépôt "${conflict.depot_id?.nom}". Un chauffeur ne peut appartenir qu'à un seul dépôt.`,
        });
      }
    }

    // Auto-generate vehicle_id: VH-<depot prefix>-<padded count>
    const depotPrefix = depot.nom.substring(0, 3).toUpperCase().replace(/\s/g, '');
    const count       = await Vehicle.countDocuments({ depot_id });
    const vehicle_id  = `VH-${depotPrefix}-${String(count + 1).padStart(3, '0')}`;

    const defaults = TYPE_DEFAULTS[vehicle_type] ?? TYPE_DEFAULTS.camion;

    const vehicle = await Vehicle.create({
      vehicle_id,
      label,
      vehicle_type,
      capacity:     capacity     ?? defaults.capacity,
      depot_id,
      chauffeur_id:       chauffeur_id       ?? null,
      chauffeur_username: chauffeur_username ?? null,
      shift_start:  shift_start  ?? defaults.shift_start,
      shift_end:    shift_end    ?? defaults.shift_end,
    });

    const populated = await Vehicle.findById(vehicle._id)
      .populate('depot_id', 'nom region')
      .lean();

    return res.status(201).json(populated);
  } catch (err) {
    console.error('[vehicleController] createVehicle', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// ── PUT /api/vehicles/:id ─────────────────────────────────────────────────────
export const updateVehicle = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      label, vehicle_type, capacity, status, depot_id,
      chauffeur_id, chauffeur_username,
      shift_start, shift_end,
    } = req.body;

    const vehicle = await Vehicle.findById(id).lean();
    if (!vehicle) return res.status(404).json({ error: 'Véhicule introuvable.' });

    const targetDepot = depot_id ?? vehicle.depot_id.toString();

    // If assigning a chauffeur, check unique-depot rule
    const incomingChauffeur = chauffeur_id !== undefined ? chauffeur_id : vehicle.chauffeur_id;
    if (incomingChauffeur) {
      const conflict = await Vehicle.findOne({
        chauffeur_id: incomingChauffeur,
        depot_id:     { $ne: targetDepot },
        _id:          { $ne: id },
      }).populate('depot_id', 'nom').lean();
      if (conflict) {
        return res.status(400).json({
          error: `Ce chauffeur est déjà affecté au dépôt "${conflict.depot_id?.nom}". Un chauffeur ne peut appartenir qu'à un seul dépôt.`,
        });
      }
    }

    const updated = await Vehicle.findByIdAndUpdate(
      id,
      {
        ...(label        !== undefined && { label }),
        ...(vehicle_type !== undefined && { vehicle_type }),
        ...(capacity     !== undefined && { capacity }),
        ...(status       !== undefined && { status }),
        ...(depot_id     !== undefined && { depot_id }),
        ...(chauffeur_id !== undefined && { chauffeur_id, chauffeur_username: chauffeur_username ?? null }),
        ...(shift_start  !== undefined && { shift_start }),
        ...(shift_end    !== undefined && { shift_end }),
      },
      { new: true, runValidators: true }
    ).populate('depot_id', 'nom region');

    return res.json(updated);
  } catch (err) {
    console.error('[vehicleController] updateVehicle', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

// ── DELETE /api/vehicles/:id ──────────────────────────────────────────────────
export const deleteVehicle = async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Véhicule introuvable.' });
    return res.json({ success: true, vehicle_id: vehicle.vehicle_id });
  } catch (err) {
    console.error('[vehicleController] deleteVehicle', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};
