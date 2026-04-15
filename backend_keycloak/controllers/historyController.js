import Trajet from '../models/Trajet.js';
import UserLog from '../models/UserLog.js';

export const handleGetHistory = async (req, res) => {
  try {
    const {
      limit = 50,
      status,
      date_from,
      date_to,
      page = 1,
    } = req.query;

    const filter = {};
    if (status) filter.solver_status = status.toUpperCase();
    if (date_from || date_to) {
      filter.createdAt = {};
      if (date_from) filter.createdAt.$gte = new Date(date_from);
      if (date_to)   filter.createdAt.$lte = new Date(date_to);
    }

    const pageSize = Math.min(Number(limit), 100);
    const skip = (Number(page) - 1) * pageSize;

    const [trajets, total] = await Promise.all([
      Trajet.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      Trajet.countDocuments(filter),
    ]);

    // Log action
    await UserLog.findOneAndUpdate(
      { keycloak_id: req.userId },
      {
        $set: { username: req.username, email: req.email, lastLogin: new Date() },
        $push: { logs: { action: 'HISTORY_VIEWED', metadata: { filter } } },
      },
      { upsert: true }
    );

    return res.status(200).json({
      data: trajets,
      total,
      page: Number(page),
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error('[historyController]', err);
    return res.status(500).json({ error: 'Erreur lors de la récupération de l\'historique.' });
  }
};

export const handleGetTrajetById = async (req, res) => {
  try {
    const trajet = await Trajet.findById(req.params.id).lean();
    if (!trajet) return res.status(404).json({ error: 'Trajet introuvable.' });
    return res.status(200).json(trajet);
  } catch (err) {
    console.error('[historyController] getById', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

export const handleDeleteTrajet = async (req, res) => {
  try {
    const trajet = await Trajet.findByIdAndDelete(req.params.id);
    if (!trajet) return res.status(404).json({ error: 'Trajet introuvable.' });

    await UserLog.findOneAndUpdate(
      { keycloak_id: req.userId },
      {
        $set: { username: req.username, email: req.email, lastLogin: new Date() },
        $push: { logs: { action: 'TRAJET_DELETED', metadata: { trajet_id: req.params.id } } },
      },
      { upsert: true }
    );

    return res.status(200).json({ message: 'Trajet supprimé.' });
  } catch (err) {
    console.error('[historyController] delete', err);
    return res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
};
