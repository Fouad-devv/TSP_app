import { useState, useEffect, useRef } from 'react';
import {
  FiSearch, FiUserPlus, FiEdit2, FiTrash2, FiRefreshCw,
  FiToggleLeft, FiToggleRight, FiKey, FiX, FiCheck,
} from 'react-icons/fi';
import useUsersAdmin from '../hooks/useUsersAdmin';
import AppLayout from '../components/AppLayout';
import Spinner from '../components/Spinner';

// ── Role badge ───────────────────────────────────────────────────────────────
const ROLE_COLOR = {
  admin:     { bg: '#e6394620', color: '#e63946', border: '#e6394640' },
  analyst:   { bg: '#2a9d8f20', color: '#2a9d8f', border: '#2a9d8f40' },
  chauffeur: { bg: '#f4a26120', color: '#f4a261', border: '#f4a26140' },
};

function RoleBadge({ role }) {
  const s = ROLE_COLOR[role] || { bg: '#8b949e20', color: '#8b949e', border: '#8b949e40' };
  return (
    <span style={{
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
    }}>
      {role}
    </span>
  );
}

// ── Status pill ───────────────────────────────────────────────────────────────
function StatusPill({ enabled }) {
  return (
    <span style={{
      background: enabled ? '#2a9d8f20' : '#8b949e20',
      color:      enabled ? '#2a9d8f'   : '#8b949e',
      border:     `1px solid ${enabled ? '#2a9d8f40' : '#8b949e40'}`,
      borderRadius: 10, padding: '2px 10px', fontSize: 11, fontWeight: 600,
    }}>
      {enabled ? 'Actif' : 'Inactif'}
    </span>
  );
}

// ── User Modal (create / edit) ────────────────────────────────────────────────
const ROLES_OPTIONS = ['admin', 'analyst', 'chauffeur'];

function UserModal({ mode, user, onClose, onSave }) {
  const [form, setForm] = useState({
    username:  user?.username  || '',
    email:     user?.email     || '',
    firstName: user?.firstName || '',
    lastName:  user?.lastName  || '',
    password:  '',
    roles:     user?.appRoles  || [],
  });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const toggle = (r) =>
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(r) ? f.roles.filter((x) => x !== r) : [...f.roles, r],
    }));

  const handleSubmit = async () => {
    if (!form.username && mode === 'create') { setErr('Username requis.'); return; }
    setSaving(true);
    setErr('');
    try {
      await onSave(form);
      onClose();
    } catch (e) {
      setErr(e.response?.data?.error || e.message || 'Erreur.');
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = {
    background: '#0d1117', border: '1px solid #30363d', borderRadius: 6,
    color: '#e6edf3', padding: '8px 12px', fontSize: 13, width: '100%',
    outline: 'none',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#00000080', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 9999,
    }}>
      <div style={{
        background: '#161b22', border: '1px solid #30363d', borderRadius: 12,
        width: 460, padding: 28,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ color: '#e6edf3', margin: 0, fontSize: 16, fontWeight: 700 }}>
            {mode === 'create' ? 'Nouvel utilisateur' : 'Modifier l\'utilisateur'}
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer' }}>
            <FiX size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'create' && (
            <div>
              <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 4 }}>Username *</label>
              <input style={inputStyle} value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })} />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 4 }}>Prénom</label>
              <input style={inputStyle} value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div>
              <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 4 }}>Nom</label>
              <input style={inputStyle} value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
          </div>

          <div>
            <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 4 }}>Email</label>
            <input style={inputStyle} type="email" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>

          <div>
            <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 4 }}>
              {mode === 'create' ? 'Mot de passe' : 'Nouveau mot de passe (laisser vide pour ne pas changer)'}
            </label>
            <input style={inputStyle} type="password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={mode === 'edit' ? '••••••••' : ''} />
          </div>

          <div>
            <label style={{ color: '#8b949e', fontSize: 12, display: 'block', marginBottom: 8 }}>Rôles</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {ROLES_OPTIONS.map((r) => {
                const active = form.roles.includes(r);
                const s = ROLE_COLOR[r];
                return (
                  <button key={r} onClick={() => toggle(r)} style={{
                    background: active ? s.bg : 'transparent',
                    border: `1px solid ${active ? s.border : '#30363d'}`,
                    color: active ? s.color : '#8b949e',
                    borderRadius: 6, padding: '6px 14px', fontSize: 12,
                    fontWeight: 600, cursor: 'pointer', textTransform: 'uppercase',
                  }}>
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          {err && <div style={{ color: '#e63946', fontSize: 12 }}>{err}</div>}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
            <button onClick={onClose} style={{
              background: 'transparent', border: '1px solid #30363d',
              color: '#8b949e', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontSize: 13,
            }}>
              Annuler
            </button>
            <button onClick={handleSubmit} disabled={saving} style={{
              background: saving ? '#30363d' : '#e63946', border: 'none',
              color: '#fff', borderRadius: 6, padding: '8px 20px',
              cursor: saving ? 'default' : 'pointer', fontSize: 13, fontWeight: 600,
            }}>
              {saving ? 'Enregistrement…' : (mode === 'create' ? 'Créer' : 'Enregistrer')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Delete confirmation ───────────────────────────────────────────────────────
function DeleteModal({ user, onClose, onConfirm }) {
  const [loading, setLoading] = useState(false);
  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#00000080', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 9999,
    }}>
      <div style={{
        background: '#161b22', border: '1px solid #e6394640', borderRadius: 12, width: 400, padding: 28,
      }}>
        <h3 style={{ color: '#e6edf3', margin: '0 0 12px', fontSize: 16 }}>Supprimer l'utilisateur ?</h3>
        <p style={{ color: '#8b949e', margin: '0 0 20px', fontSize: 13 }}>
          Êtes-vous sûr de vouloir supprimer <strong style={{ color: '#e6edf3' }}>{user.username}</strong> ?
          Cette action est irréversible.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{
            background: 'transparent', border: '1px solid #30363d',
            color: '#8b949e', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontSize: 13,
          }}>
            Annuler
          </button>
          <button disabled={loading} onClick={async () => {
            setLoading(true);
            await onConfirm();
            setLoading(false);
          }} style={{
            background: loading ? '#30363d' : '#e63946', border: 'none',
            color: '#fff', borderRadius: 6, padding: '8px 20px',
            cursor: loading ? 'default' : 'pointer', fontSize: 13, fontWeight: 600,
          }}>
            {loading ? 'Suppression…' : 'Supprimer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Reset password inline ─────────────────────────────────────────────────────
function ResetPwModal({ user, onClose, onSave }) {
  const [pw,  setPw]  = useState('');
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  const inputStyle = {
    background: '#0d1117', border: '1px solid #30363d', borderRadius: 6,
    color: '#e6edf3', padding: '8px 12px', fontSize: 13, width: '100%', outline: 'none',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#00000080', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 9999,
    }}>
      <div style={{
        background: '#161b22', border: '1px solid #30363d', borderRadius: 12, width: 380, padding: 28,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ color: '#e6edf3', margin: 0, fontSize: 16 }}>Réinitialiser le mot de passe</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer' }}>
            <FiX size={18} />
          </button>
        </div>
        <p style={{ color: '#8b949e', fontSize: 13, margin: '0 0 16px' }}>
          Utilisateur : <strong style={{ color: '#e6edf3' }}>{user.username}</strong>
        </p>
        <input style={inputStyle} type="password" placeholder="Nouveau mot de passe"
          value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div style={{ color: '#e63946', fontSize: 12, marginTop: 8 }}>{err}</div>}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
          <button onClick={onClose} style={{
            background: 'transparent', border: '1px solid #30363d',
            color: '#8b949e', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontSize: 13,
          }}>Annuler</button>
          <button disabled={saving || !pw} onClick={async () => {
            setSaving(true); setErr('');
            try { await onSave(pw); onClose(); }
            catch (e) { setErr(e.response?.data?.error || 'Erreur.'); setSaving(false); }
          }} style={{
            background: saving || !pw ? '#30363d' : '#f4a261', border: 'none',
            color: '#fff', borderRadius: 6, padding: '8px 20px',
            cursor: saving || !pw ? 'default' : 'pointer', fontSize: 13, fontWeight: 600,
          }}>
            {saving ? 'Enregistrement…' : 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function UsersPage() {
  const {
    users, loading, error, fetchUsers,
    createUser, updateUser, deleteUser, toggleStatus, resetPassword,
  } = useUsersAdmin();

  const [search,  setSearch]  = useState('');
  const [modal,   setModal]   = useState(null); // null | {type, user?}
  const searchTimer           = useRef(null);

  useEffect(() => { fetchUsers(''); }, []);

  const handleSearch = (val) => {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchUsers(val), 400);
  };

  const closeModal = () => setModal(null);

  const doCreate = async (form) => {
    await createUser(form);
    fetchUsers(search);
  };

  const doUpdate = async (form) => {
    const u = modal.user;
    await updateUser(u.id, {
      email:     form.email,
      firstName: form.firstName,
      lastName:  form.lastName,
      roles:     form.roles,
    });
    if (form.password) {
      await resetPassword(u.id, form.password);
    }
    fetchUsers(search);
  };

  const doDelete = async () => {
    await deleteUser(modal.user.id);
    fetchUsers(search);
    closeModal();
  };

  const doToggle = async (user) => {
    await toggleStatus(user.id, !user.enabled);
    fetchUsers(search);
  };

  const doResetPw = async (pw) => {
    await resetPassword(modal.user.id, pw);
  };

  return (
    <AppLayout>
    <div style={{ padding: 4 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ color: '#e6edf3', margin: 0, fontSize: 22, fontWeight: 700 }}>Gestion des Utilisateurs</h1>
          <p style={{ color: '#8b949e', margin: '4px 0 0', fontSize: 13 }}>
            Administration des accès — {users.length} utilisateur{users.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button onClick={() => setModal({ type: 'create' })} style={{
          background: '#e63946', border: 'none', color: '#fff', borderRadius: 8,
          padding: '9px 18px', cursor: 'pointer', fontSize: 13, fontWeight: 600,
          display: 'flex', alignItems: 'center', gap: 7,
        }}>
          <FiUserPlus size={15} /> Nouvel utilisateur
        </button>
      </div>

      {/* Search + Refresh */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: 360 }}>
          <FiSearch size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#8b949e' }} />
          <input
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Rechercher par nom, email…"
            style={{
              background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
              color: '#e6edf3', padding: '9px 12px 9px 34px', fontSize: 13,
              width: '100%', outline: 'none',
            }}
          />
        </div>
        <button onClick={() => fetchUsers(search)} style={{
          background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
          color: '#8b949e', padding: '9px 14px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
        }}>
          <FiRefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
          Actualiser
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div style={{
          background: '#e6394620', border: '1px solid #e6394640', borderRadius: 8,
          color: '#e63946', padding: '10px 16px', marginBottom: 16, fontSize: 13,
        }}>
          {error}
        </div>
      )}

      {/* Table */}
      <div style={{
        background: '#161b22', border: '1px solid #30363d', borderRadius: 12, overflow: 'hidden',
      }}>
        {/* Table header */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1.5fr 2fr 1.4fr 100px 130px',
          padding: '10px 20px', borderBottom: '1px solid #30363d',
          background: '#0d1117',
        }}>
          {['Utilisateur', 'Email', 'Rôles', 'Statut', 'Actions'].map((h) => (
            <span key={h} style={{ color: '#8b949e', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
              {h}
            </span>
          ))}
        </div>

        {/* Rows */}
        {loading && !users.length ? (
          <Spinner label="Chargement…" padY={40} />
        ) : !users.length ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: '#8b949e', fontSize: 13 }}>
            Aucun utilisateur trouvé.
          </div>
        ) : (
          users.map((u, i) => (
            <div key={u.id} style={{
              display: 'grid', gridTemplateColumns: '1.5fr 2fr 1.4fr 100px 130px',
              padding: '14px 20px', borderBottom: i < users.length - 1 ? '1px solid #21262d' : 'none',
              alignItems: 'center',
              transition: 'background 0.15s',
            }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#0d1117'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              {/* Username + name */}
              <div>
                <div style={{ color: '#e6edf3', fontWeight: 600, fontSize: 13 }}>{u.username}</div>
                {(u.firstName || u.lastName) && (
                  <div style={{ color: '#8b949e', fontSize: 12 }}>{`${u.firstName || ''} ${u.lastName || ''}`.trim()}</div>
                )}
              </div>

              {/* Email */}
              <div style={{ color: '#8b949e', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {u.email || '—'}
              </div>

              {/* Roles */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {u.appRoles?.length
                  ? u.appRoles.map((r) => <RoleBadge key={r} role={r} />)
                  : <span style={{ color: '#8b949e', fontSize: 12 }}>—</span>}
              </div>

              {/* Status */}
              <div><StatusPill enabled={u.enabled} /></div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: 6 }}>
                <ActionBtn icon={<FiEdit2 size={13} />} title="Modifier"
                  color="#2a9d8f" onClick={() => setModal({ type: 'edit', user: u })} />
                <ActionBtn icon={<FiKey size={13} />} title="Mot de passe"
                  color="#f4a261" onClick={() => setModal({ type: 'resetpw', user: u })} />
                <ActionBtn icon={u.enabled ? <FiToggleRight size={13} /> : <FiToggleLeft size={13} />}
                  title={u.enabled ? 'Désactiver' : 'Activer'}
                  color={u.enabled ? '#8b949e' : '#2a9d8f'}
                  onClick={() => doToggle(u)} />
                <ActionBtn icon={<FiTrash2 size={13} />} title="Supprimer"
                  color="#e63946" onClick={() => setModal({ type: 'delete', user: u })} />
              </div>
            </div>
          ))
        )}
      </div>

      {/* Stats bar */}
      <div style={{ display: 'flex', gap: 16, marginTop: 16 }}>
        {['admin', 'analyst', 'chauffeur'].map((role) => {
          const count = users.filter((u) => u.appRoles?.includes(role)).length;
          const s = ROLE_COLOR[role];
          return (
            <div key={role} style={{
              background: '#161b22', border: `1px solid ${s.border}`, borderRadius: 8,
              padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ color: s.color, fontWeight: 700, fontSize: 18 }}>{count}</span>
              <span style={{ color: '#8b949e', fontSize: 12, textTransform: 'uppercase' }}>{role}</span>
            </div>
          );
        })}
        <div style={{
          background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
          padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <span style={{ color: '#2a9d8f', fontWeight: 700, fontSize: 18 }}>
            {users.filter((u) => u.enabled).length}
          </span>
          <span style={{ color: '#8b949e', fontSize: 12, textTransform: 'uppercase' }}>Actifs</span>
        </div>
      </div>

      {/* Modals */}
      {modal?.type === 'create' && (
        <UserModal mode="create" onClose={closeModal} onSave={doCreate} />
      )}
      {modal?.type === 'edit' && (
        <UserModal mode="edit" user={modal.user} onClose={closeModal} onSave={doUpdate} />
      )}
      {modal?.type === 'delete' && (
        <DeleteModal user={modal.user} onClose={closeModal} onConfirm={doDelete} />
      )}
      {modal?.type === 'resetpw' && (
        <ResetPwModal user={modal.user} onClose={closeModal} onSave={doResetPw} />
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
    </AppLayout>
  );
}

// Small icon button
function ActionBtn({ icon, title, color, onClick }) {
  return (
    <button title={title} onClick={onClick} style={{
      background: 'transparent', border: `1px solid #30363d`, borderRadius: 6,
      color, padding: '5px 7px', cursor: 'pointer', display: 'flex', alignItems: 'center',
      transition: 'border-color 0.15s, background 0.15s',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = color; e.currentTarget.style.background = `${color}15`; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#30363d'; e.currentTarget.style.background = 'transparent'; }}
    >
      {icon}
    </button>
  );
}
