import UserLog from '../models/UserLog.js';

export const handleGetMe = async (req, res) => {
  try {
    const role = req.roles?.includes('admin')
      ? 'admin'
      : req.roles?.includes('analyst')
      ? 'analyst'
      : 'unknown';

    // Upsert user record + update lastLogin
    const user = await UserLog.findOneAndUpdate(
      { keycloak_id: req.userId },
      {
        $set: { username: req.username, email: req.email, role, lastLogin: new Date() },
        $push: { logs: { action: 'LOGIN' } },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      keycloak_id: user.keycloak_id,
      username: user.username,
      email: user.email,
      role: user.role,
      lastLogin: user.lastLogin,
    });
  } catch (err) {
    console.error('[usersController] getMe', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};

export const handleGetStats = async (req, res) => {
  try {
    const [Trajet, Ville] = await Promise.all([
      import('../models/Trajet.js').then((m) => m.default),
      import('../models/Ville.js').then((m) => m.default),
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalTrajets,
      trajetAujourdhui,
      statusCounts,
      totalVilles,
      totalDepotsCount,
      lastTrajet,
    ] = await Promise.all([
      Trajet.countDocuments(),
      Trajet.countDocuments({ createdAt: { $gte: today } }),
      Trajet.aggregate([{ $group: { _id: '$solver_status', count: { $sum: 1 } } }]),
      Ville.countDocuments(),
      Ville.countDocuments({ isDepot: true }),
      Trajet.findOne().sort({ createdAt: -1 }).lean(),
    ]);

    const totalKm = await Trajet.aggregate([
      { $group: { _id: null, total: { $sum: '$total_distance_km' } } },
    ]);

    return res.status(200).json({
      totalTrajets,
      trajetAujourdhui,
      statusCounts: Object.fromEntries(statusCounts.map((s) => [s._id, s.count])),
      totalVilles,
      totalDepotsCount,
      totalKmOptimises: totalKm[0]?.total ?? 0,
      lastTrajetDate: lastTrajet?.createdAt ?? null,
    });
  } catch (err) {
    console.error('[usersController] getStats', err);
    return res.status(500).json({ error: 'Erreur serveur.' });
  }
};
