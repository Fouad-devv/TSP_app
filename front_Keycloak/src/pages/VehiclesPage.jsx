import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import AppLayout from '../components/AppLayout';
import useAxiosPrivate from '../api/useAxiosPrivate';
import { FiTruck, FiPlus, FiTrash2, FiEdit2, FiCheck, FiX, FiUser } from 'react-icons/fi';
import Spinner from '../components/Spinner';

// ── Constants ────────────────────────────────────────────────────────────────
const VEHICLE_META = {
  camion:      { icon: '🚚', label: 'Camion',      color: '#e63946' },
  '4x4':       { icon: '🚙', label: '4×4',         color: '#f4a261' },
  helicoptere: { icon: '🚁', label: 'Hélicoptère', color: '#2a9d8f' },
};

const STATUS_META = {
  disponible:     { label: 'Disponible',    color: '#2a9d8f', bg: 'rgba(42,157,143,0.12)' },
  en_mission:     { label: 'En mission',    color: '#f4a261', bg: 'rgba(244,162,97,0.12)' },
  en_maintenance: { label: 'Maintenance',   color: '#8b949e', bg: 'rgba(139,148,158,0.12)' },
};

const TYPE_DEFAULTS = {
  camion:      { capacity: 10000, shift_start: 360,  shift_end: 1080 },
  '4x4':       { capacity: 4000,  shift_start: 360,  shift_end: 1200 },
  helicoptere: { capacity: 2000,  shift_start: 480,  shift_end: 960  },
};

const toHHMM = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
};
const fromHHMM = (str) => {
  const [h = 0, m = 0] = str.split(':').map(Number);
  return h * 60 + m;
};

// ── Empty form ────────────────────────────────────────────────────────────────
const emptyForm = () => ({
  label: '',
  vehicle_type: 'camion',
  capacity: TYPE_DEFAULTS.camion.capacity,
  depot_id: '',
  chauffeur_id: '',
  chauffeur_username: '',
  shift_start: TYPE_DEFAULTS.camion.shift_start,
  shift_end: TYPE_DEFAULTS.camion.shift_end,
});

// ── Component ─────────────────────────────────────────────────────────────────
export default function VehiclesPage() {
  const api = useAxiosPrivate();

  const [depots,    setDepots]    = useState([]);
  const [chauffeurs, setChauffeurs] = useState([]);
  const [vehicles,  setVehicles]  = useState([]);
  const [loading,   setLoading]   = useState(true);

  // Filters
  const [filterDepot,  setFilterDepot]  = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Add form
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState(emptyForm());
  const [adding,  setAdding]  = useState(false);

  // Edit
  const [editId,  setEditId]  = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving,  setSaving]  = useState(false);

  // ── Fetch helpers ────────────────────────────────────────────────────────
  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterDepot)  params.depot_id = filterDepot;
      if (filterStatus) params.status   = filterStatus;
      const { data } = await api.get('/api/vehicles', { params });
      setVehicles(data);
    } catch { toast.error('Erreur chargement véhicules.'); }
    finally { setLoading(false); }
  }, [filterDepot, filterStatus]);

  useEffect(() => { fetchVehicles(); }, [fetchVehicles]);

  useEffect(() => {
    api.get('/api/villes').then(({ data }) => setDepots(data.filter((v) => v.isDepot))).catch(() => {});
    api.get('/api/admin/users', { params: { max: 200 } })
      .then(({ data }) => setChauffeurs(data.filter((u) => u.appRoles?.includes('chauffeur'))))
      .catch(() => {});
  }, []);

  // Auto-fill defaults when type changes
  const applyTypeDefaults = (type, form, setForm) => {
    const d = TYPE_DEFAULTS[type] ?? TYPE_DEFAULTS.camion;
    setForm({ ...form, vehicle_type: type, capacity: d.capacity, shift_start: d.shift_start, shift_end: d.shift_end });
  };

  // ── Add ──────────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!addForm.label.trim()) return toast.error('Nom requis.');
    if (!addForm.depot_id) return toast.error('Sélectionnez un dépôt.');
    setAdding(true);
    try {
      const payload = {
        label:       addForm.label.trim(),
        vehicle_type: addForm.vehicle_type,
        capacity:    Number(addForm.capacity),
        depot_id:    addForm.depot_id,
        shift_start: addForm.shift_start,
        shift_end:   addForm.shift_end,
      };
      if (addForm.chauffeur_id) {
        const ch = chauffeurs.find((c) => c.id === addForm.chauffeur_id);
        payload.chauffeur_id       = addForm.chauffeur_id;
        payload.chauffeur_username = ch?.username ?? '';
      }
      await api.post('/api/vehicles', payload);
      toast.success('Véhicule ajouté.');
      setShowAdd(false);
      setAddForm(emptyForm());
      fetchVehicles();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur création.');
    } finally { setAdding(false); }
  };

  // ── Edit ─────────────────────────────────────────────────────────────────
  const startEdit = (veh) => {
    setEditId(veh._id);
    setEditForm({
      label:              veh.label,
      vehicle_type:       veh.vehicle_type,
      capacity:           veh.capacity,
      status:             veh.status,
      depot_id:           veh.depot_id?._id ?? veh.depot_id,
      chauffeur_id:       veh.chauffeur_id ?? '',
      chauffeur_username: veh.chauffeur_username ?? '',
      shift_start:        veh.shift_start,
      shift_end:          veh.shift_end,
    });
  };
  const cancelEdit = () => setEditId(null);

  const handleSave = async (id) => {
    setSaving(true);
    try {
      const payload = {
        label:       editForm.label,
        vehicle_type: editForm.vehicle_type,
        capacity:    Number(editForm.capacity),
        status:      editForm.status,
        depot_id:    editForm.depot_id,
        shift_start: editForm.shift_start,
        shift_end:   editForm.shift_end,
        chauffeur_id: editForm.chauffeur_id || null,
      };
      if (editForm.chauffeur_id) {
        const ch = chauffeurs.find((c) => c.id === editForm.chauffeur_id);
        payload.chauffeur_username = ch?.username ?? editForm.chauffeur_username ?? '';
      } else {
        payload.chauffeur_username = null;
      }
      await api.put(`/api/vehicles/${id}`, payload);
      toast.success('Véhicule mis à jour.');
      setEditId(null);
      fetchVehicles();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur mise à jour.');
    } finally { setSaving(false); }
  };

  // ── Delete ───────────────────────────────────────────────────────────────
  const handleDelete = async (id, label) => {
    if (!window.confirm(`Supprimer le véhicule "${label}" ?`)) return;
    try {
      await api.delete(`/api/vehicles/${id}`);
      toast.success('Véhicule supprimé.');
      fetchVehicles();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erreur suppression.');
    }
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const card  = { background: '#161b22', border: '1px solid #30363d', borderRadius: 10, padding: '16px 18px', marginBottom: 14 };
  const inp   = { background: '#0d1117', border: '1px solid #30363d', borderRadius: 6, color: '#e6edf3', padding: '6px 10px', fontSize: 13 };
  const btnPrimary = { background: '#e63946', border: 'none', color: '#fff', borderRadius: 6, padding: '7px 16px', cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 };
  const btnGhost   = { background: 'none', border: '1px solid #30363d', color: '#8b949e', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', fontSize: 12 };

  // ── Form row helper ───────────────────────────────────────────────────────
  const FormRow = ({ label, children }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 120 }}>
      <span style={{ color: '#8b949e', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</span>
      {children}
    </div>
  );

  const ChauffeurSelect = ({ value, onChange, excludeDepot }) => {
    const available = excludeDepot
      ? chauffeurs // show all; backend enforces unique-depot rule
      : chauffeurs;
    return (
      <select value={value} onChange={onChange}
        style={{ ...inp, width: '100%' }}>
        <option value="">— Non assigné —</option>
        {available.map((c) => (
          <option key={c.id} value={c.id}>
            {c.firstName || c.username} {c.lastName || ''} (@{c.username})
          </option>
        ))}
      </select>
    );
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <FiTruck size={22} style={{ color: '#e63946' }} />
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>Véhicules</h2>
            <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>
              Gérez la flotte par dépôt — assignez des chauffeurs et gérez les statuts.
            </p>
          </div>
          <button onClick={() => { setShowAdd((p) => !p); setAddForm(emptyForm()); }}
            style={{ ...btnPrimary, marginLeft: 'auto' }}>
            <FiPlus size={13} /> Ajouter
          </button>
        </div>

        {/* ── Add form ─────────────────────────────────────────────────────── */}
        {showAdd && (
          <div style={{ ...card, border: '1px solid #e6394660' }}>
            <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13, marginBottom: 14 }}>
              Nouveau véhicule
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
              <FormRow label="Nom">
                <input placeholder="ex: Camion Béni-Mellal 1" value={addForm.label}
                  onChange={(e) => setAddForm({ ...addForm, label: e.target.value })}
                  style={{ ...inp, width: '100%' }} />
              </FormRow>

              <FormRow label="Type">
                <select value={addForm.vehicle_type}
                  onChange={(e) => applyTypeDefaults(e.target.value, addForm, setAddForm)}
                  style={{ ...inp, width: '100%' }}>
                  {Object.entries(VEHICLE_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.icon} {v.label}</option>
                  ))}
                </select>
              </FormRow>

              <FormRow label="Dépôt">
                <select value={addForm.depot_id}
                  onChange={(e) => setAddForm({ ...addForm, depot_id: e.target.value })}
                  style={{ ...inp, width: '100%' }}>
                  <option value="">— Choisir —</option>
                  {depots.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
                </select>
              </FormRow>

              <FormRow label="Capacité (kg)">
                <input type="number" min={1} value={addForm.capacity}
                  onChange={(e) => setAddForm({ ...addForm, capacity: Number(e.target.value) })}
                  style={{ ...inp, width: '100%' }} />
              </FormRow>

              <FormRow label="Début shift">
                <input type="time" value={toHHMM(addForm.shift_start)}
                  onChange={(e) => setAddForm({ ...addForm, shift_start: fromHHMM(e.target.value) })}
                  style={{ ...inp, width: '100%', colorScheme: 'dark' }} />
              </FormRow>

              <FormRow label="Fin shift">
                <input type="time" value={toHHMM(addForm.shift_end)}
                  onChange={(e) => setAddForm({ ...addForm, shift_end: fromHHMM(e.target.value) })}
                  style={{ ...inp, width: '100%', colorScheme: 'dark' }} />
              </FormRow>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 12 }}>
              <FormRow label="Chauffeur (optionnel)">
                <ChauffeurSelect value={addForm.chauffeur_id}
                  onChange={(e) => setAddForm({ ...addForm, chauffeur_id: e.target.value })} />
              </FormRow>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={handleAdd} disabled={adding} style={btnPrimary}>
                <FiCheck size={13} /> {adding ? '…' : 'Créer'}
              </button>
              <button onClick={() => setShowAdd(false)} style={btnGhost}>Annuler</button>
            </div>
          </div>
        )}

        {/* ── Filters ──────────────────────────────────────────────────────── */}
        <div style={{ ...card }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={filterDepot} onChange={(e) => setFilterDepot(e.target.value)}
              style={{ ...inp, flex: 1, minWidth: 160 }}>
              <option value="">— Tous les dépôts —</option>
              {depots.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
            </select>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
              style={{ ...inp, flex: 1, minWidth: 140 }}>
              <option value="">— Tous les statuts —</option>
              {Object.entries(STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <span style={{ color: '#8b949e', fontSize: 12, whiteSpace: 'nowrap' }}>
              {vehicles.length} véhicule(s)
            </span>
          </div>
        </div>

        {/* ── Vehicle list ─────────────────────────────────────────────────── */}
        {loading ? (
          <Spinner label="Chargement…" padY={20} />
        ) : vehicles.length === 0 ? (
          <div style={{ color: '#8b949e', fontSize: 13, textAlign: 'center', padding: '32px 0' }}>
            Aucun véhicule trouvé. Ajoutez-en un avec le bouton ci-dessus.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {vehicles.map((veh) => {
              const meta   = VEHICLE_META[veh.vehicle_type] ?? VEHICLE_META.camion;
              const stMeta = STATUS_META[veh.status] ?? STATUS_META.disponible;
              const isEditing = editId === veh._id;

              if (isEditing) {
                return (
                  <div key={veh._id} style={{ ...card, marginBottom: 0, border: `1px solid ${meta.color}80` }}>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                      <FormRow label="Nom">
                        <input value={editForm.label}
                          onChange={(e) => setEditForm({ ...editForm, label: e.target.value })}
                          style={{ ...inp, width: '100%' }} />
                      </FormRow>
                      <FormRow label="Type">
                        <select value={editForm.vehicle_type}
                          onChange={(e) => applyTypeDefaults(e.target.value, editForm, setEditForm)}
                          style={{ ...inp, width: '100%' }}>
                          {Object.entries(VEHICLE_META).map(([k, v]) => (
                            <option key={k} value={k}>{v.icon} {v.label}</option>
                          ))}
                        </select>
                      </FormRow>
                      <FormRow label="Dépôt">
                        <select value={editForm.depot_id}
                          onChange={(e) => setEditForm({ ...editForm, depot_id: e.target.value })}
                          style={{ ...inp, width: '100%' }}>
                          {depots.map((d) => <option key={d._id} value={d._id}>{d.nom}</option>)}
                        </select>
                      </FormRow>
                      <FormRow label="Statut">
                        <select value={editForm.status}
                          onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                          style={{ ...inp, width: '100%' }}>
                          {Object.entries(STATUS_META).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                          ))}
                        </select>
                      </FormRow>
                      <FormRow label="Capacité (kg)">
                        <input type="number" min={1} value={editForm.capacity}
                          onChange={(e) => setEditForm({ ...editForm, capacity: Number(e.target.value) })}
                          style={{ ...inp, width: '100%' }} />
                      </FormRow>
                      <FormRow label="Début shift">
                        <input type="time" value={toHHMM(editForm.shift_start)}
                          onChange={(e) => setEditForm({ ...editForm, shift_start: fromHHMM(e.target.value) })}
                          style={{ ...inp, width: '100%', colorScheme: 'dark' }} />
                      </FormRow>
                      <FormRow label="Fin shift">
                        <input type="time" value={toHHMM(editForm.shift_end)}
                          onChange={(e) => setEditForm({ ...editForm, shift_end: fromHHMM(e.target.value) })}
                          style={{ ...inp, width: '100%', colorScheme: 'dark' }} />
                      </FormRow>
                    </div>
                    <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
                      <FormRow label="Chauffeur">
                        <ChauffeurSelect value={editForm.chauffeur_id}
                          onChange={(e) => setEditForm({ ...editForm, chauffeur_id: e.target.value })} />
                      </FormRow>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => handleSave(veh._id)} disabled={saving} style={btnPrimary}>
                        <FiCheck size={13} /> {saving ? '…' : 'Enregistrer'}
                      </button>
                      <button onClick={cancelEdit} style={btnGhost}>Annuler</button>
                    </div>
                  </div>
                );
              }

              return (
                <div key={veh._id} style={{
                  background: '#161b22', border: `1px solid #30363d`,
                  borderRadius: 10, padding: '12px 16px',
                  display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
                }}>
                  {/* Type icon */}
                  <span style={{ fontSize: 22, flexShrink: 0 }}>{meta.icon}</span>

                  {/* Main info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ color: '#e6edf3', fontWeight: 700, fontSize: 14 }}>{veh.label}</span>
                      <span style={{ color: '#8b949e', fontSize: 11 }}>{veh.vehicle_id}</span>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 12,
                        background: stMeta.bg, color: stMeta.color,
                        border: `1px solid ${stMeta.color}50`,
                      }}>{stMeta.label}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 14, marginTop: 4, flexWrap: 'wrap' }}>
                      <span style={{ color: '#8b949e', fontSize: 11 }}>
                        📍 {veh.depot_id?.nom ?? '—'}
                      </span>
                      <span style={{ color: '#8b949e', fontSize: 11 }}>
                        ⚖ {veh.capacity.toLocaleString()} kg
                      </span>
                      <span style={{ color: '#8b949e', fontSize: 11 }}>
                        🕐 {toHHMM(veh.shift_start)}–{toHHMM(veh.shift_end)}
                      </span>
                      {veh.chauffeur_username && (
                        <span style={{ color: '#58a6ff', fontSize: 11, display: 'flex', alignItems: 'center', gap: 3 }}>
                          <FiUser size={10} /> {veh.chauffeur_username}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button onClick={() => startEdit(veh)} title="Modifier"
                      style={{ ...btnGhost, padding: '5px 9px' }}>
                      <FiEdit2 size={13} />
                    </button>
                    <button onClick={() => handleDelete(veh._id, veh.label)} title="Supprimer"
                      style={{ ...btnGhost, padding: '5px 9px', color: '#e63946', borderColor: '#e6394660' }}>
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
