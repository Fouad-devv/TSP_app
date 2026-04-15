import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AppLayout from '../components/AppLayout';
import { useVilles, useSolveMutation } from '../hooks/useRouteQuery';
import useAppStore from '../store/useAppStore';
import useAxiosPrivate from '../api/useAxiosPrivate';
import useBlockedRoutes from '../hooks/useBlockedRoutes';
import Spinner from '../components/Spinner';
import {
  FiCpu, FiCheck, FiPlus, FiTrash2, FiUser, FiAlertTriangle, FiToggleLeft, FiToggleRight,
  FiRefreshCw,
} from 'react-icons/fi';

// ── Constants ────────────────────────────────────────────────────────────────
const VEHICLE_META = {
  camion:      { icon: '🚚', label: 'Camion',      color: '#e63946' },
  '4x4':       { icon: '🚙', label: '4×4',         color: '#f4a261' },
  helicoptere: { icon: '🚁', label: 'Hélicoptère', color: '#2a9d8f' },
};

const STATUS_META = {
  disponible:     { label: 'Disponible',  color: '#2a9d8f' },
  en_mission:     { label: 'En mission',  color: '#f4a261' },
  en_maintenance: { label: 'Maintenance', color: '#8b949e' },
};

const toHHMM_v = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
};

const AID_META = {
  medical:       { icon: '🏥', label: 'Médical',       color: '#e63946' },
  food:          { icon: '🍞', label: 'Alimentaire',   color: '#f4a261' },
  shelter:       { icon: '⛺', label: 'Abri',          color: '#457b9d' },
  search_rescue: { icon: '🆘', label: 'SAR',           color: '#e76f51' },
  general:       { icon: '📦', label: 'Général',       color: '#8b949e' },
};

const DESTRUCTION_COLOR = ['#2a9d8f', '#8ecae6', '#f4a261', '#e76f51', '#e63946', '#6d0b0b'];

const AID_FILTERS = ['all', 'medical', 'food', 'shelter', 'search_rescue'];

// ── Helpers ──────────────────────────────────────────────────────────────────

// ── Component ────────────────────────────────────────────────────────────────
export default function SolverPage() {
  const navigate  = useNavigate();
  const api       = useAxiosPrivate();
  const { data: villes = [], isLoading } = useVilles();
  const solveMutation = useSolveMutation();
  const { setActiveRoute } = useAppStore();

  const depots   = villes.filter((v) =>  v.isDepot);
  const villages = villes.filter((v) => !v.isDepot);

  // Form state
  const [selectedDepotIds, setSelectedDepotIds] = useState([]);
  const [selectedVillageIds, setSelectedVillageIds] = useState([]);
  const [aidFilter, setAidFilter] = useState('all');
  const [w1, setW1] = useState(1.0);
  const [w2, setW2] = useState(10.0);
  const [w3, setW3] = useState(25.0);
  const [timeLimit, setTimeLimit] = useState(30);

  // Search / filter state
  const [depotSearch,  setDepotSearch]  = useState('');
  const [depotRegion,  setDepotRegion]  = useState('');
  const [zoneSearch,   setZoneSearch]   = useState('');
  const [zoneRegion,   setZoneRegion]   = useState('');

  // Chauffeur users list (fetched once)
  const [chauffeurs, setChauffeurs] = useState([]);
  useEffect(() => {
    api.get('/api/admin/users', { params: { max: 200 } })
      .then(({ data }) => setChauffeurs(data.filter((u) => u.appRoles?.includes('chauffeur'))))
      .catch(() => {});
  }, []);

  // DB vehicles fetched when depot selection changes
  const [dbVehicles,      setDbVehicles]      = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  // Which vehicle _ids are checked for deployment
  const [deployedIds, setDeployedIds] = useState(new Set());
  // Overridden chauffeur per vehicle _id: { [_id]: { chauffeur_id, chauffeur_username } }
  const [vehChauffeurs, setVehChauffeurs] = useState({});

  useEffect(() => {
    if (!selectedDepotIds.length) { setDbVehicles([]); setDeployedIds(new Set()); return; }
    setLoadingVehicles(true);
    // Fetch disponible vehicles for all selected depots
    Promise.all(
      selectedDepotIds.map((id) =>
        api.get('/api/vehicles', { params: { depot_id: id, status: 'disponible' } })
          .then(({ data }) => data)
          .catch(() => [])
      )
    ).then((results) => {
      const all = results.flat();
      setDbVehicles(all);
      // Auto-select all by default
      setDeployedIds(new Set(all.map((v) => v._id)));
      // Pre-fill chauffeur assignments from DB
      const pre = {};
      all.forEach((v) => {
        if (v.chauffeur_id) pre[v._id] = { chauffeur_id: v.chauffeur_id, chauffeur_username: v.chauffeur_username };
      });
      setVehChauffeurs(pre);
    }).finally(() => setLoadingVehicles(false));
  }, [selectedDepotIds.join(',')]); // eslint-disable-line

  const toggleDeploy = (id) =>
    setDeployedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const updateVehChauffeur = (vehicleId, chauffeurId) => {
    const ch = chauffeurs.find((c) => c.id === chauffeurId);
    setVehChauffeurs((prev) => ({
      ...prev,
      [vehicleId]: chauffeurId
        ? { chauffeur_id: chauffeurId, chauffeur_username: ch?.username ?? '' }
        : undefined,
    }));
  };

  // Blocked routes
  const { routes: blockedRoutes, fetchRoutes: fetchBlocked, addRoute: addBlocked, toggleActive: toggleBlocked, removeRoute: removeBlocked } = useBlockedRoutes();
  const [newBlock, setNewBlock] = useState({ from: '', to: '', reason: '', bidirectional: true });
  const [addingBlock, setAddingBlock] = useState(false);

  useEffect(() => { fetchBlocked(); }, []);

  const handleAddBlocked = async () => {
    if (!newBlock.from || !newBlock.to) return toast.error('Sélectionnez les deux extrémités.');
    if (newBlock.from === newBlock.to) return toast.error('Les deux localités doivent être différentes.');
    setAddingBlock(true);
    try {
      await addBlocked({ from_ville: newBlock.from, to_ville: newBlock.to, reason: newBlock.reason, bidirectional: newBlock.bidirectional });
      setNewBlock({ from: '', to: '', reason: '', bidirectional: true });
      toast.success('Axe bloqué ajouté.');
    } catch (e) {
      toast.error(e.response?.data?.error || 'Erreur ajout blocage.');
    } finally {
      setAddingBlock(false);
    }
  };

  // Derived region lists
  const depotRegions  = useMemo(() => ['', ...new Set(depots.map((d) => d.region))].sort(), [depots]);
  const zoneRegions   = useMemo(() => ['', ...new Set(villages.map((v) => v.region))].sort(), [villages]);

  // Filtered depots
  const filteredDepots = useMemo(() => {
    const q = depotSearch.trim().toLowerCase();
    return depots.filter((d) =>
      (!q || d.nom.toLowerCase().includes(q)) &&
      (!depotRegion || d.region === depotRegion)
    );
  }, [depots, depotSearch, depotRegion]);

  // Filtered zones
  const filteredVillages = useMemo(() => {
    const q = zoneSearch.trim().toLowerCase();
    return villages.filter((v) =>
      (aidFilter === 'all' || v.aidType === aidFilter) &&
      (!q || v.nom.toLowerCase().includes(q)) &&
      (!zoneRegion || v.region === zoneRegion)
    );
  }, [villages, aidFilter, zoneSearch, zoneRegion]);

  // ── Selection handlers ────────────────────────────────────────────────────
  const toggleDepot = (id) =>
    setSelectedDepotIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  const toggleVillage = (id) =>
    setSelectedVillageIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDepotIds.length) return toast.error('Sélectionnez au moins un dépôt.');
    if (!selectedVillageIds.length) return toast.error('Sélectionnez au moins une zone sinistrée.');
    const deployedVehicles = dbVehicles.filter((v) => deployedIds.has(v._id));
    if (!deployedVehicles.length) return toast.error('Activez au moins un véhicule.');

    const allIds = [...selectedDepotIds, ...selectedVillageIds];
    const toastId = toast.loading('Optimisation MDVRPTW-HF en cours…');

    try {
      const result = await solveMutation.mutateAsync({
        depot_ids: selectedDepotIds,
        ville_ids: allIds,
        vehicles: deployedVehicles.map((v) => {
          const ch = vehChauffeurs[v._id];
          return {
            id:           v._id,
            vehicle_type: v.vehicle_type,
            capacity:     v.capacity,
            shift_start:  v.shift_start,
            shift_end:    v.shift_end,
            ...(ch ? { chauffeur_id: ch.chauffeur_id, chauffeur_username: ch.chauffeur_username } : {}),
          };
        }),
        w1, w2, w3,
        time_limit_seconds: timeLimit,
      });

      toast.success(
        `Optimisation terminée — ${result.total_distance_km} km · ⏱ makespan ${Math.round(result.makespan_min ?? 0)} min · ${result.num_vehicles_used} véhicules · ${result.solver_status}`,
        { id: toastId, duration: 6000 }
      );
      setActiveRoute(result);
      navigate('/map');
    } catch (err) {
      const data = err?.response?.data;
      const msg  = data?.detail || data?.error || err?.message || 'Erreur optimisation.';
      console.error('[SolverPage]', data);
      toast.error(String(msg).slice(0, 200), { id: toastId });
    }
  };

  // ── Styles ────────────────────────────────────────────────────────────────
  const card  = { background: '#161b22', border: '1px solid #30363d', borderRadius: 10, padding: '16px 18px', marginBottom: 14 };
  const label = { color: '#8b949e', fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 8, display: 'block' };
  const input = { background: '#0d1117', border: '1px solid #30363d', borderRadius: 6, color: '#e6edf3', padding: '6px 10px', fontSize: 13, width: '100%' };
  const sectionTitle = (icon, title, sub) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <span style={{ fontSize: 18 }}>{icon}</span>
      <div>
        <div style={{ fontWeight: 700, color: '#e6edf3', fontSize: 14 }}>{title}</div>
        {sub && <div style={{ color: '#8b949e', fontSize: 11 }}>{sub}</div>}
      </div>
    </div>
  );

  if (isLoading) return <AppLayout><Spinner label="Chargement…" /></AppLayout>;

  return (
    <AppLayout>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <FiCpu size={22} style={{ color: '#e63946' }} />
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>
              Optimisation MDVRPTW-HF
            </h2>
            <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>
              min Z = W1 · ΣΣ c<sub>ijk</sub> · x<sub>ijk</sub> + W2 · ΣΣ P<sub>i</sub> · T<sup>k</sup><sub>i</sub>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>

          {/* ── Section 1: Dépôts ─────────────────────────────────────────── */}
          <div style={card}>
            {sectionTitle('🏭', 'Dépôts logistiques', `${selectedDepotIds.length}/${depots.length} sélectionné(s)`)}

            {/* Depot filters */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <input
                type="search" placeholder="🔍 Rechercher un dépôt…"
                value={depotSearch} onChange={(e) => setDepotSearch(e.target.value)}
                style={{ ...input, flex: 1, minWidth: 160 }}
              />
              <select value={depotRegion} onChange={(e) => setDepotRegion(e.target.value)}
                style={{ ...input, flex: 1, minWidth: 160 }}>
                <option value="">— Toutes les régions —</option>
                {depotRegions.filter(Boolean).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <button type="button" onClick={() => setSelectedDepotIds(filteredDepots.map((d) => d._id))}
                style={{ fontSize: 11, color: '#2a9d8f', background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Tout sélectionner
              </button>
              <button type="button" onClick={() => setSelectedDepotIds([])}
                style={{ fontSize: 11, color: '#8b949e', background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Tout désélectionner
              </button>
            </div>

            <div style={{ fontSize: 11, color: '#8b949e', marginBottom: 8 }}>
              {filteredDepots.length} dépôt(s) affiché(s)
            </div>

            <div style={{ maxHeight: 320, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {filteredDepots.map((d) => {
                const active = selectedDepotIds.includes(d._id);
                return (
                  <button key={d._id} type="button" onClick={() => toggleDepot(d._id)}
                    style={{
                      background: active ? '#457b9d22' : '#0d1117',
                      border: `1px solid ${active ? '#457b9d' : '#30363d'}`,
                      borderRadius: 8, padding: '10px 12px', cursor: 'pointer', textAlign: 'left',
                    }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#e6edf3', fontSize: 13, fontWeight: 600 }}>📍 {d.nom}</span>
                      {active && <FiCheck size={14} style={{ color: '#457b9d' }} />}
                    </div>
                    <div style={{ color: '#8b949e', fontSize: 11, marginTop: 3 }}>
                      Pop. {(d.population ?? 0).toLocaleString()}
                    </div>
                    <div style={{ color: '#457b9d', fontSize: 10, marginTop: 2 }}>{d.region}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Section 2: Zones sinistrées ───────────────────────────────── */}
          <div style={card}>
            {sectionTitle('🚨', 'Zones sinistrées (Cibles C)', `${selectedVillageIds.length} zone(s) sélectionnée(s)`)}

            {/* Search + region filter */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <input
                type="search" placeholder="🔍 Rechercher une zone…"
                value={zoneSearch} onChange={(e) => setZoneSearch(e.target.value)}
                style={{ ...input, flex: 1, minWidth: 160 }}
              />
              <select value={zoneRegion} onChange={(e) => setZoneRegion(e.target.value)}
                style={{ ...input, flex: 1, minWidth: 160 }}>
                <option value="">— Toutes les régions —</option>
                {zoneRegions.filter(Boolean).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>

            {/* Aid type filter */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              {AID_FILTERS.map((f) => (
                <button key={f} type="button" onClick={() => setAidFilter(f)}
                  style={{
                    background: aidFilter === f ? '#30363d' : 'transparent',
                    border: `1px solid ${aidFilter === f ? '#58a6ff' : '#30363d'}`,
                    borderRadius: 20, padding: '3px 10px', cursor: 'pointer', fontSize: 11,
                    color: aidFilter === f ? '#58a6ff' : '#8b949e',
                  }}>
                  {f === 'all' ? '🗺 Toutes' : `${AID_META[f]?.icon} ${AID_META[f]?.label}`}
                </button>
              ))}
              <button type="button" onClick={() => setSelectedVillageIds(filteredVillages.map((v) => v._id))}
                style={{ marginLeft: 'auto', fontSize: 11, color: '#2a9d8f', background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Tout sélectionner
              </button>
              <button type="button" onClick={() => setSelectedVillageIds([])}
                style={{ fontSize: 11, color: '#8b949e', background: 'none', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Tout désélectionner
              </button>
            </div>

            <div style={{ fontSize: 11, color: '#8b949e', marginBottom: 8 }}>
              {filteredVillages.length} zone(s) affichée(s) · {villages.length} au total
            </div>

            {/* Village grid */}
            <div style={{ maxHeight: 480, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 6 }}>
              {filteredVillages.map((v) => {
                const checked = selectedVillageIds.includes(v._id);
                const aid     = AID_META[v.aidType] ?? AID_META.general;
                const dlvl    = v.destructionLevel ?? 0;
                return (
                  <button key={v._id} type="button" onClick={() => toggleVillage(v._id)}
                    style={{
                      background: checked ? `${aid.color}18` : '#0d1117',
                      border: `1px solid ${checked ? aid.color : '#30363d'}`,
                      borderRadius: 8, padding: '9px 11px', cursor: 'pointer', textAlign: 'left',
                    }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <span style={{ fontSize: 14 }}>{aid.icon}</span>
                        <span style={{ color: '#e6edf3', fontSize: 12, fontWeight: checked ? 700 : 500, marginLeft: 5 }}>
                          {v.nom}
                        </span>
                        {v.requiresHelicopter && (
                          <span title="Hélicoptère requis" style={{ marginLeft: 4, fontSize: 12 }}>🚁</span>
                        )}
                      </div>
                      {checked && <FiCheck size={12} style={{ color: aid.color, flexShrink: 0 }} />}
                    </div>

                    {/* Destruction level bar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5 }}>
                      <div style={{ display: 'flex', gap: 2 }}>
                        {[0,1,2,3,4].map((i) => (
                          <div key={i} style={{
                            width: 8, height: 4, borderRadius: 2,
                            background: i < dlvl ? DESTRUCTION_COLOR[dlvl] : '#30363d',
                          }} />
                        ))}
                      </div>
                      <span style={{ color: '#8b949e', fontSize: 10 }}>Niv.{dlvl}</span>
                    </div>

                    <div style={{ color: '#8b949e', fontSize: 10, marginTop: 3 }}>
                      {(v.demand ?? 0).toLocaleString()} kg · P:{v.priority}/10 · R:{Math.round((v.accessibility ?? 1) * 100)}%
                    </div>
                    {v.demands && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2, marginTop: 3 }}>
                        {[['food','🍞'],['medical','🏥'],['shelter','🏠'],['search_rescue','🚨'],['general','📦']].map(([k, ic]) => (
                          <span key={k} style={{ fontSize: 9, color: '#8b949e' }}>{ic}{(v.demands[k] ?? 0).toLocaleString()}</span>
                        ))}
                      </div>
                    )}
                    <div style={{ color: '#58a6ff', fontSize: 9, marginTop: 2, opacity: 0.7 }}>{v.region}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── Section 3: Flotte (DB véhicules) ─────────────────────────── */}
          <div style={card}>
            {sectionTitle('🚛', `Flotte — ${deployedIds.size} véhicule(s) déployé(s) / ${dbVehicles.length} disponible(s)`,
              selectedDepotIds.length ? 'Cochez les véhicules à déployer · assignez un chauffeur avant de lancer' : 'Sélectionnez d\'abord un dépôt'
            )}

            {!selectedDepotIds.length ? (
              <div style={{ color: '#8b949e', fontSize: 12, padding: '8px 0' }}>
                Aucun dépôt sélectionné — les véhicules disponibles apparaîtront ici.
              </div>
            ) : loadingVehicles ? (
              <Spinner label="Chargement des véhicules…" size={20} padY={8} />
            ) : dbVehicles.length === 0 ? (
              <div style={{ color: '#f4a261', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <FiAlertTriangle size={13} />
                Aucun véhicule disponible pour ce(s) dépôt(s). Ajoutez-en depuis la page <strong>Véhicules</strong>.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {dbVehicles.map((veh) => {
                  const meta     = VEHICLE_META[veh.vehicle_type] ?? VEHICLE_META.camion;
                  const deployed = deployedIds.has(veh._id);
                  const chState  = vehChauffeurs[veh._id];
                  return (
                    <div key={veh._id}
                      style={{
                        background: deployed ? '#0d1117' : '#0d1117',
                        border: `1px solid ${deployed ? meta.color + '60' : '#30363d'}`,
                        borderRadius: 8, padding: '10px 12px',
                        opacity: deployed ? 1 : 0.45,
                        transition: 'opacity 0.15s, border-color 0.15s',
                      }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        {/* Deploy checkbox */}
                        <input type="checkbox" checked={deployed}
                          onChange={() => toggleDeploy(veh._id)}
                          style={{ width: 15, height: 15, cursor: 'pointer', accentColor: meta.color }} />

                        {/* Type + label */}
                        <span style={{ color: meta.color, fontWeight: 700, fontSize: 13 }}>
                          {meta.icon} {veh.label}
                        </span>
                        <span style={{ color: '#8b949e', fontSize: 11 }}>{veh.vehicle_id}</span>

                        {/* Stats */}
                        <span style={{ color: '#8b949e', fontSize: 11 }}>⚖ {veh.capacity.toLocaleString()} kg</span>
                        <span style={{ color: '#8b949e', fontSize: 11 }}>
                          🕐 {toHHMM_v(veh.shift_start)}–{toHHMM_v(veh.shift_end)}
                        </span>
                        <span style={{ color: '#8b949e', fontSize: 11 }}>📍 {veh.depot_id?.nom ?? '—'}</span>
                      </div>

                      {/* Chauffeur assignment */}
                      {deployed && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, paddingTop: 8, borderTop: '1px solid #21262d' }}>
                          <FiUser size={12} style={{ color: '#8b949e', flexShrink: 0 }} />
                          <span style={{ color: '#8b949e', fontSize: 11, whiteSpace: 'nowrap' }}>Chauffeur</span>
                          <select
                            value={chState?.chauffeur_id || ''}
                            onChange={(e) => updateVehChauffeur(veh._id, e.target.value)}
                            style={{
                              background: '#0d1117', border: '1px solid #30363d', borderRadius: 5,
                              color: chState?.chauffeur_id ? '#e6edf3' : '#8b949e',
                              fontSize: 12, padding: '4px 8px', flex: 1, outline: 'none',
                            }}
                          >
                            <option value="">— Non assigné —</option>
                            {chauffeurs.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.firstName || c.username} {c.lastName || ''} (@{c.username})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Type hints */}
                      {deployed && veh.vehicle_type === 'helicoptere' && (
                        <div style={{ color: '#2a9d8f', fontSize: 10, marginTop: 5 }}>
                          🚁 Ignore l'accessibilité terrain · Vitesse 120 km/h · Distance à vol d'oiseau
                        </div>
                      )}
                      {deployed && veh.vehicle_type === 'camion' && (
                        <div style={{ color: '#8b949e', fontSize: 10, marginTop: 5 }}>
                          🚚 Routes goudronnées uniquement (R ≥ 0.6) · 60 km/h
                        </div>
                      )}
                      {deployed && veh.vehicle_type === '4x4' && (
                        <div style={{ color: '#8b949e', fontSize: 10, marginTop: 5 }}>
                          🚙 Pistes & routes dégradées (R ≥ 0.3) · 45 km/h
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Section 4: Axes bloqués ──────────────────────────────────── */}
          <div style={card}>
            {sectionTitle('⛔', `Axes Bloqués (${blockedRoutes.filter(r=>r.active).length} actif(s))`, 'Routes impraticables — le solveur redirige automatiquement (hélicoptères non affectés)')}

            {/* Add form */}
            <div style={{ background: '#0d1117', borderRadius: 8, padding: '12px 14px', marginBottom: 12 }}>
              <div style={{ color: '#8b949e', fontSize: 11, fontWeight: 700, letterSpacing: 1, marginBottom: 10 }}>
                AJOUTER UN BLOCAGE
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>De</div>
                  <select value={newBlock.from} onChange={(e) => setNewBlock((b) => ({ ...b, from: e.target.value }))} style={{ ...input, width: '100%' }}>
                    <option value="">— Localité —</option>
                    {villes.map((v) => <option key={v._id} value={v._id}>{v.nom}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1, minWidth: 140 }}>
                  <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>Vers</div>
                  <select value={newBlock.to} onChange={(e) => setNewBlock((b) => ({ ...b, to: e.target.value }))} style={{ ...input, width: '100%' }}>
                    <option value="">— Localité —</option>
                    {villes.map((v) => <option key={v._id} value={v._id}>{v.nom}</option>)}
                  </select>
                </div>
                <div style={{ flex: 2, minWidth: 160 }}>
                  <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>Raison (optionnel)</div>
                  <input placeholder="ex: pont effondré, route coupée…" value={newBlock.reason}
                    onChange={(e) => setNewBlock((b) => ({ ...b, reason: e.target.value }))}
                    style={{ ...input, width: '100%' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input type="checkbox" checked={newBlock.bidirectional}
                      onChange={(e) => setNewBlock((b) => ({ ...b, bidirectional: e.target.checked }))} />
                    <span style={{ color: '#8b949e', fontSize: 11 }}>Bidirectionnel</span>
                  </label>
                  <button type="button" disabled={addingBlock} onClick={handleAddBlocked} style={{
                    background: '#e63946', border: 'none', color: '#fff', borderRadius: 6,
                    padding: '7px 16px', cursor: addingBlock ? 'default' : 'pointer',
                    fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5,
                  }}>
                    <FiPlus size={12} /> {addingBlock ? '…' : 'Bloquer'}
                  </button>
                </div>
              </div>
            </div>

            {/* Blocked list */}
            {blockedRoutes.length === 0 ? (
              <div style={{ color: '#8b949e', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
                Aucun axe bloqué — tous les trajets sont praticables.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {blockedRoutes.map((r) => (
                  <div key={r._id} style={{
                    display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
                    background: r.active ? '#e6394610' : '#30363d20',
                    border: `1px solid ${r.active ? '#e6394640' : '#30363d'}`,
                    borderRadius: 8, padding: '8px 12px',
                    opacity: r.active ? 1 : 0.55,
                  }}>
                    {/* Route label */}
                    <span style={{ fontSize: 14 }}>⛔</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: r.active ? '#e6edf3' : '#8b949e', fontWeight: 600, fontSize: 13 }}>
                        {r.from_ville?.nom ?? '?'} {r.bidirectional ? '↔' : '→'} {r.to_ville?.nom ?? '?'}
                      </div>
                      {r.reason && <div style={{ color: '#8b949e', fontSize: 11 }}>{r.reason}</div>}
                    </div>
                    {/* Status badge */}
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 4,
                      background: r.active ? '#e6394620' : '#30363d',
                      color: r.active ? '#e63946' : '#8b949e',
                      border: `1px solid ${r.active ? '#e6394640' : '#30363d'}`,
                    }}>{r.active ? 'ACTIF' : 'INACTIF'}</span>
                    {/* Héli note */}
                    <span title="Les hélicoptères ignorent ce blocage" style={{ color: '#2a9d8f', fontSize: 11 }}>🚁 ok</span>
                    {/* Toggle */}
                    <button type="button" title={r.active ? 'Désactiver' : 'Activer'}
                      onClick={() => toggleBlocked(r._id, !r.active)}
                      style={{ background: 'none', border: '1px solid #30363d', borderRadius: 5, padding: '4px 6px', cursor: 'pointer', color: r.active ? '#f4a261' : '#2a9d8f' }}>
                      {r.active ? <FiToggleRight size={14} /> : <FiToggleLeft size={14} />}
                    </button>
                    {/* Delete */}
                    <button type="button" title="Supprimer ce blocage"
                      onClick={() => removeBlocked(r._id)}
                      style={{ background: 'none', border: '1px solid #e6394640', borderRadius: 5, padding: '4px 6px', cursor: 'pointer', color: '#e63946' }}>
                      <FiTrash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Section 5: Paramètres objectif ───────────────────────────── */}
          <div style={card}>
            {sectionTitle('⚖️', 'Fonction objectif', 'min Z = W1·distance + W2·urgence + W3·makespan')}
            <div className="objective-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              <div>
                <span style={label}>W1 — Distance : {w1.toFixed(1)}</span>
                <input type="range" min={0.1} max={5} step={0.1} value={w1}
                  onChange={(e) => setW1(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#2a9d8f' }} />
                <div style={{ color: '#8b949e', fontSize: 10, marginTop: 3 }}>
                  Élevé = privilégier les trajets courts
                </div>
              </div>
              <div>
                <span style={label}>W2 — Urgence : {w2.toFixed(1)}</span>
                <input type="range" min={0.1} max={50} step={0.5} value={w2}
                  onChange={(e) => setW2(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#e63946' }} />
                <div style={{ color: '#8b949e', fontSize: 10, marginTop: 3 }}>
                  Élevé = réduire les retards sur zones prioritaires
                </div>
              </div>
              <div>
                <span style={label}>W3 — Makespan : {w3.toFixed(1)}</span>
                <input type="range" min={0.5} max={30} step={0.5} value={w3}
                  onChange={(e) => setW3(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#f4a261' }} />
                <div style={{ color: '#8b949e', fontSize: 10, marginTop: 3 }}>
                  Élevé = répartir sur plusieurs véhicules en parallèle
                </div>
              </div>
            </div>

            {/* Time limit */}
            <div style={{ marginTop: 14, background: '#0d1117', borderRadius: 6, padding: '10px 14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ ...label, margin: 0 }}>⏱ Limite de temps OR-Tools</span>
                <span style={{ color: '#e6edf3', fontWeight: 700, fontSize: 15 }}>{timeLimit}s</span>
              </div>
              <input type="range" min={5} max={600} step={5} value={timeLimit}
                onChange={(e) => setTimeLimit(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#457b9d' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                <span style={{ color: '#8b949e', fontSize: 10 }}>5s — rapide</span>
                <span style={{ color: timeLimit >= 120 ? '#2a9d8f' : '#8b949e', fontSize: 10 }}>
                  {timeLimit < 30 ? '⚡ Rapide' : timeLimit < 120 ? '⚖️ Équilibré' : timeLimit < 300 ? '🎯 Précis' : '🏆 Très précis'}
                </span>
                <span style={{ color: '#8b949e', fontSize: 10 }}>600s — quasi-optimal</span>
              </div>
            </div>

            {/* Summary */}
            <div style={{ marginTop: 14, background: '#0d1117', borderRadius: 6, padding: '10px 12px', display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <Stat label="Zones" value={selectedVillageIds.length} />
              <Stat label="Dépôts" value={selectedDepotIds.length} />
              <Stat label="Véhicules" value={deployedIds.size} />
              <Stat label="Capacité totale"
                value={`${dbVehicles.filter((v) => deployedIds.has(v._id)).reduce((s, v) => s + v.capacity, 0).toLocaleString()} kg`} />
              <Stat label="Demande totale"
                value={`${villages.filter((v) => selectedVillageIds.includes(v._id)).reduce((s, v) => s + (v.demand ?? 0), 0).toLocaleString()} kg`} />
            </div>
          </div>

          {/* ── Submit ──────────────────────────────────────────────────────── */}
          <button type="submit" disabled={solveMutation.isPending}
            style={{
              width: '100%', padding: '14px', borderRadius: 8, border: 'none',
              background: solveMutation.isPending ? '#30363d' : 'linear-gradient(90deg, #e63946, #c1121f)',
              color: '#fff', fontWeight: 700, fontSize: 15,
              cursor: solveMutation.isPending ? 'not-allowed' : 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
            <FiCpu size={18} />
            {solveMutation.isPending ? 'OR-Tools en cours…' : 'Lancer l\'optimisation'}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div style={{ color: '#8b949e', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 15 }}>{value}</div>
    </div>
  );
}
