export const requireRole = (role) => (req, res, next) => {
  const token = req.kauth?.grant?.access_token;

  if (!token) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }

  const roles = token.content?.realm_access?.roles ?? [];
  const ok = token.hasRealmRole(role) || roles.includes(role);

  if (!ok) {
    return res.status(403).json({ error: `Accès refusé. Rôle requis : ${role}`, vosRoles: roles });
  }

  next();
};

export const requireAnyRole = (...roles) => (req, res, next) => {
  const token = req.kauth?.grant?.access_token;

  if (!token) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }

  const tokenRoles = token.content?.realm_access?.roles ?? [];
  const ok = roles.some((r) => token.hasRealmRole(r) || tokenRoles.includes(r));

  if (!ok) {
    return res.status(403).json({ error: `Accès refusé. Rôles requis : ${roles.join(' ou ')}`, vosRoles: tokenRoles });
  }

  next();
};
