// Middleware/attachUserId.js

export const attachUserId = (req, res, next) => {
  if (req.kauth?.grant?.access_token?.content) {
    const token = req.kauth.grant.access_token.content;
    req.userId   = token.sub;
    req.username = token.preferred_username;
    req.email    = token.email;
    req.roles    = token.realm_access?.roles ?? [];

  }
  next();
};
