import * as kc from '../services/keycloakAdminService.js';

// GET /api/admin/users?search=&first=0&max=100
export const handleListUsers = async (req, res) => {
  try {
    const { search = '', first = 0, max = 100 } = req.query;
    const users = await kc.listUsers({ search, first: +first, max: +max });
    return res.json(users);
  } catch (err) {
    console.error('[usersAdmin] listUsers:', err.message);
    return res.status(500).json({ error: 'Impossible de récupérer les utilisateurs.' });
  }
};

// POST /api/admin/users
export const handleCreateUser = async (req, res) => {
  try {
    const { username, email, firstName, lastName, password, roles = [] } = req.body;
    if (!username) return res.status(400).json({ error: 'username requis.' });

    const newId = await kc.createUser({ username, email, firstName, lastName, password, roles });
    return res.status(201).json({ id: newId, message: 'Utilisateur créé.' });
  } catch (err) {
    console.error('[usersAdmin] createUser:', err.message, err.response?.data);
    const msg = err.response?.data?.errorMessage || err.message;
    return res.status(500).json({ error: msg });
  }
};

// PUT /api/admin/users/:id
export const handleUpdateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, firstName, lastName, enabled, roles } = req.body;

    await kc.updateUser(id, { email, firstName, lastName, enabled });

    if (roles !== undefined) {
      await kc.setUserRoles(id, roles);
    }

    return res.json({ message: 'Utilisateur mis à jour.' });
  } catch (err) {
    console.error('[usersAdmin] updateUser:', err.message);
    return res.status(500).json({ error: 'Impossible de mettre à jour l\'utilisateur.' });
  }
};

// DELETE /api/admin/users/:id
export const handleDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    await kc.deleteUser(id);
    return res.json({ message: 'Utilisateur supprimé.' });
  } catch (err) {
    console.error('[usersAdmin] deleteUser:', err.message);
    return res.status(500).json({ error: 'Impossible de supprimer l\'utilisateur.' });
  }
};

// PATCH /api/admin/users/:id/status
export const handleToggleStatus = async (req, res) => {
  try {
    const { id }      = req.params;
    const { enabled } = req.body;
    await kc.setUserEnabled(id, !!enabled);
    return res.json({ message: `Utilisateur ${enabled ? 'activé' : 'désactivé'}.` });
  } catch (err) {
    console.error('[usersAdmin] toggleStatus:', err.message);
    return res.status(500).json({ error: 'Impossible de modifier le statut.' });
  }
};

// POST /api/admin/users/:id/reset-password
export const handleResetPassword = async (req, res) => {
  try {
    const { id }       = req.params;
    const { password } = req.body;
    if (!password) return res.status(400).json({ error: 'password requis.' });
    await kc.resetPassword(id, password);
    return res.json({ message: 'Mot de passe réinitialisé.' });
  } catch (err) {
    console.error('[usersAdmin] resetPassword:', err.message);
    return res.status(500).json({ error: 'Impossible de réinitialiser le mot de passe.' });
  }
};
