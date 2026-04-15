import axios from 'axios';

const KC_URL   = (process.env.KEYCLOAK_SERVER_URL || 'http://localhost:8081').replace(/\/$/, '');
const REALM    = process.env.KEYCLOAK_REALM || 'TSP_PROJECT';
const ADM_USER = process.env.KEYCLOAK_ADMIN_USER     || 'admin';
const ADM_PASS = process.env.KEYCLOAK_ADMIN_PASSWORD || 'admin';

let _token     = null;
let _tokenExp  = 0;

async function getAdminToken() {
  if (_token && Date.now() < _tokenExp - 10_000) return _token;

  const params = new URLSearchParams({
    grant_type: 'password',
    client_id:  'admin-cli',
    username:   ADM_USER,
    password:   ADM_PASS,
  });

  const { data } = await axios.post(
    `${KC_URL}/realms/master/protocol/openid-connect/token`,
    params,
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );

  _token    = data.access_token;
  _tokenExp = Date.now() + data.expires_in * 1000;
  return _token;
}

async function adminHeaders() {
  const token = await getAdminToken();
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

const base = () => `${KC_URL}/admin/realms/${REALM}`;

// ── Users ────────────────────────────────────────────────────────────────────

export async function listUsers({ search = '', first = 0, max = 100 } = {}) {
  const headers = await adminHeaders();
  const params  = { briefRepresentation: false, first, max };
  if (search) params.search = search;

  const { data: users } = await axios.get(`${base()}/users`, { headers, params });

  // Fetch roles for each user in parallel (batched)
  const withRoles = await Promise.all(
    users.map(async (u) => {
      try {
        const { data: roleMappings } = await axios.get(
          `${base()}/users/${u.id}/role-mappings/realm`,
          { headers }
        );
        const appRoles = ['admin', 'analyst', 'chauffeur'];
        u.appRoles = roleMappings
          .filter((r) => appRoles.includes(r.name))
          .map((r) => r.name);
      } catch {
        u.appRoles = [];
      }
      return u;
    })
  );

  return withRoles;
}

export async function getUser(userId) {
  const headers = await adminHeaders();
  const { data } = await axios.get(`${base()}/users/${userId}`, { headers });
  return data;
}

export async function createUser({ username, email, firstName, lastName, password, roles = [] }) {
  const headers = await adminHeaders();

  const userRep = {
    username,
    email,
    firstName: firstName || '',
    lastName:  lastName  || '',
    enabled:   true,
    emailVerified: true,
    credentials: password
      ? [{ type: 'password', value: password, temporary: false }]
      : [],
  };

  const res = await axios.post(`${base()}/users`, userRep, { headers });
  // Location header contains the new user URL
  const location = res.headers['location'] || '';
  const newId    = location.split('/').pop();

  if (roles.length && newId) {
    await assignRoles(newId, roles);
  }

  return newId;
}

export async function updateUser(userId, { email, firstName, lastName, enabled }) {
  const headers = await adminHeaders();
  const patch   = {};
  if (email     !== undefined) patch.email     = email;
  if (firstName !== undefined) patch.firstName = firstName;
  if (lastName  !== undefined) patch.lastName  = lastName;
  if (enabled   !== undefined) patch.enabled   = enabled;

  await axios.put(`${base()}/users/${userId}`, patch, { headers });
}

export async function deleteUser(userId) {
  const headers = await adminHeaders();
  await axios.delete(`${base()}/users/${userId}`, { headers });
}

export async function setUserEnabled(userId, enabled) {
  const headers = await adminHeaders();
  await axios.put(`${base()}/users/${userId}`, { enabled }, { headers });
}

export async function resetPassword(userId, newPassword) {
  const headers = await adminHeaders();
  await axios.put(
    `${base()}/users/${userId}/reset-password`,
    { type: 'password', value: newPassword, temporary: false },
    { headers }
  );
}

// ── Roles ─────────────────────────────────────────────────────────────────────

async function resolveRoles(roleNames) {
  const headers         = await adminHeaders();
  const { data: allRoles } = await axios.get(`${base()}/roles`, { headers });
  return allRoles.filter((r) => roleNames.includes(r.name));
}

export async function assignRoles(userId, roleNames) {
  const headers = await adminHeaders();
  const roles   = await resolveRoles(roleNames);
  if (!roles.length) return;
  await axios.post(`${base()}/users/${userId}/role-mappings/realm`, roles, { headers });
}

export async function removeRoles(userId, roleNames) {
  const headers = await adminHeaders();
  const roles   = await resolveRoles(roleNames);
  if (!roles.length) return;
  await axios.delete(`${base()}/users/${userId}/role-mappings/realm`, {
    headers,
    data: roles,
  });
}

export async function setUserRoles(userId, newRoles) {
  // Get current app roles, remove old, assign new
  const headers = await adminHeaders();
  const { data: current } = await axios.get(
    `${base()}/users/${userId}/role-mappings/realm`,
    { headers }
  );
  const appRoles = ['admin', 'analyst', 'chauffeur'];
  const toRemove = current.filter((r) => appRoles.includes(r.name));
  if (toRemove.length) {
    await axios.delete(`${base()}/users/${userId}/role-mappings/realm`, {
      headers,
      data: toRemove,
    });
  }
  if (newRoles.length) {
    await assignRoles(userId, newRoles);
  }
}
