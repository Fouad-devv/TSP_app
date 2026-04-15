import { useState, useEffect, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import useAxiosPrivate from '../api/useAxiosPrivate';
import {
  FiRefreshCw, FiChevronDown, FiChevronRight,
  FiTruck, FiCheckCircle, FiClock, FiAlertCircle,
} from 'react-icons/fi';
import Spinner from '../components/Spinner';

// ── Constants ─────────────────────────────────────────────────────────────────
const VEH_META = {
  camion:      { icon: '🚚', color: '#e63946', label: 'Camion' },
  '4x4':       { icon: '🚙', color: '#f4a261', label: '4×4' },
  helicoptere: { icon: '🚁', color: '#2a9d8f', label: 'Hélicoptère' },
};

const ROUTE_STATUS = {
  planifiee: { label: 'Planifiée',  color: '#8b949e', bg: '#8b949e18', icon: <FiClock size={11} /> },
  en_cours:  { label: 'En cours',   color: '#f4a261', bg: '#f4a26118', icon: <FiTruck size={11} /> },
  terminee:  { label: 'Terminée',   color: '#2a9d8f', bg: '#2a9d8f18', icon: <FiCheckCircle size={11} /> },
};

const MISSION_STATUS = {
  planifiee: { label: 'Planifiée',  color: '#8b949e', dot: '#8b949e' },
  en_cours:  { label: 'En cours',   color: '#f4a261', dot: '#f4a261' },
  terminee:  { label: 'Terminée',   color: '#2a9d8f', dot: '#2a9d8f' },
};

const SOLVER_STATUS = {
  OPTIMAL:    { color: '#2a9d8f', bg: '#2a9d8f18' },
  FEASIBLE:   { color: '#f4a261', bg: '#f4a26118' },
  INFEASIBLE: { color: '#e63946', bg: '#e6394618' },
  ERROR:      { color: '#8b949e', bg: '#8b949e18' },
};

// ── Progress bar ──────────────────────────────────────────────────────────────
function ProgressBar({ pct, color, height = 6 }) {
  return (
    <div style={{ background: '#21262d', borderRadius: height, overflow: 'hidden', height }}>
      <div style={{
        width: `${pct}%`, height: '100%',
        background: pct === 100 ? '#2a9d8f' : color,
        borderRadius: height,
        transition: 'width 0.4s ease',
      }} />
    </div>
  );
}

// ── Route row inside expanded mission ────────────────────────────────────────
function RouteRow({ route, trajetId, onStatusChange }) {
  const api    = useAxiosPrivate();
  const vm     = VEH_META[route.vehicle_type] ?? VEH_META.camion;
  const rs     = ROUTE_STATUS[route.mission_status ?? 'planifiee'];
  const prog   = route.progress ?? { done: 0, total: 0, pct: 0 };
  const [busy, setBusy] = useState(false);

  const updateStatus = async (newStatus) => {
    setBusy(true);
    try {
      await api.patch(`/api/missions/${trajetId}/routes/${route.vehicle_id}/status`, { mission_status: newStatus });
      onStatusChange();
    } finally {
      setBusy(false);
    }
  };

  const nextStatus = route.mission_status === 'planifiee' ? 'en_cours'
    : route.mission_status === 'en_cours'  ? 'terminee'
    : null;

  const nextLabel  = nextStatus === 'en_cours' ? '▶ Démarrer'
    : nextStatus === 'terminee' ? '✓ Terminer'
    : null;

  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '160px 1fr 140px 120px 100px',
      gap: 12, alignItems: 'center',
      padding: '10px 16px',
      borderBottom: '1px solid #21262d',
    }}>
      {/* Vehicle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <span style={{
          background: `${vm.color}20`, color: vm.color, border: `1px solid ${vm.color}40`,
          borderRadius: 5, padding: '2px 8px', fontSize: 11, fontWeight: 700,
        }}>{vm.icon} {vm.label}</span>
      </div>

      {/* Chauffeur + progress */}
      <div>
        <div style={{ color: route.chauffeur_username ? '#e6edf3' : '#8b949e', fontSize: 12, marginBottom: 4 }}>
          {route.chauffeur_username
            ? <><span style={{ color: '#f4a261' }}>👤</span> {route.chauffeur_username}</>
            : <span style={{ color: '#8b949e', fontStyle: 'italic' }}>Non assigné</span>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ProgressBar pct={prog.pct} color={vm.color} />
          <span style={{ color: '#8b949e', fontSize: 10, whiteSpace: 'nowrap' }}>
            {prog.done}/{prog.total} arrêts ({prog.pct}%)
          </span>
        </div>
      </div>

      {/* Distance + duration */}
      <div>
        <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13 }}>{route.distance_km} km</div>
        <div style={{ color: '#8b949e', fontSize: 11 }}>{Math.round(route.duration_min ?? 0)} min</div>
      </div>

      {/* Status badge */}
      <div>
        <span style={{
          background: rs.bg, color: rs.color, border: `1px solid ${rs.color}40`,
          borderRadius: 5, padding: '3px 10px', fontSize: 11, fontWeight: 700,
          display: 'inline-flex', alignItems: 'center', gap: 5,
        }}>
          {rs.icon} {rs.label}
        </span>
      </div>

      {/* Action */}
      <div>
        {nextLabel && (
          <button disabled={busy} onClick={() => updateStatus(nextStatus)} style={{
            background: nextStatus === 'terminee' ? '#2a9d8f20' : '#f4a26120',
            border: `1px solid ${nextStatus === 'terminee' ? '#2a9d8f' : '#f4a261'}`,
            color:  nextStatus === 'terminee' ? '#2a9d8f' : '#f4a261',
            borderRadius: 6, padding: '5px 10px', cursor: busy ? 'default' : 'pointer',
            fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
          }}>
            {busy ? '…' : nextLabel}
          </button>
        )}
        {route.mission_status === 'terminee' && (
          <span style={{ color: '#2a9d8f', fontSize: 11 }}>✓ Complété</span>
        )}
      </div>
    </div>
  );
}

// ── Mission card ──────────────────────────────────────────────────────────────
function MissionCard({ mission, onRefresh }) {
  const [expanded, setExpanded] = useState(false);
  const ms   = MISSION_STATUS[mission.derived_status ?? 'planifiee'];
  const ss   = SOLVER_STATUS[mission.solver_status] ?? SOLVER_STATUS.ERROR;
  const prog = mission.global_progress ?? { done: 0, total: 0, pct: 0 };
  const routes = mission.routes ?? [];
  const assignedCount = routes.filter((r) => r.chauffeur_id).length;

  return (
    <div style={{
      background: '#161b22', border: '1px solid #30363d', borderRadius: 10,
      overflow: 'hidden', marginBottom: 10,
    }}>
      {/* Card header — clickable to expand */}
      <div
        onClick={() => setExpanded((e) => !e)}
        style={{
          display: 'grid', gridTemplateColumns: '28px 180px 1fr 120px 180px 120px',
          gap: 12, alignItems: 'center',
          padding: '14px 16px', cursor: 'pointer',
          background: expanded ? '#0d1117' : 'transparent',
          borderBottom: expanded ? '1px solid #30363d' : 'none',
        }}
      >
        {/* Expand arrow */}
        <span style={{ color: '#8b949e' }}>
          {expanded ? <FiChevronDown size={15} /> : <FiChevronRight size={15} />}
        </span>

        {/* Date + ID */}
        <div>
          <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13 }}>
            {new Date(mission.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
          <div style={{ color: '#8b949e', fontSize: 10 }}>
            {new Date(mission.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            {' · '}par {mission.triggeredByUsername ?? '—'}
          </div>
        </div>

        {/* Progress bar + stats */}
        <div style={{ paddingRight: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: '#8b949e', fontSize: 10 }}>Avancement global</span>
            <span style={{ color: '#e6edf3', fontSize: 11, fontWeight: 700 }}>{prog.pct}%</span>
          </div>
          <ProgressBar pct={prog.pct} color={ms.color} height={7} />
          <div style={{ color: '#8b949e', fontSize: 10, marginTop: 3 }}>
            {prog.done} / {prog.total} arrêts · {routes.length} véhicule(s) · {assignedCount} chauffeur(s)
          </div>
        </div>

        {/* Solver status */}
        <div>
          <span style={{
            background: ss.bg, color: ss.color, border: `1px solid ${ss.color}40`,
            borderRadius: 5, padding: '3px 10px', fontSize: 10, fontWeight: 700,
          }}>{mission.solver_status}</span>
          <div style={{ color: '#8b949e', fontSize: 10, marginTop: 4 }}>
            {mission.total_distance_km} km · Z={mission.objective_score?.toFixed(1)}
          </div>
        </div>

        {/* Mission status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%', background: ms.dot,
            boxShadow: mission.derived_status === 'en_cours' ? `0 0 6px ${ms.dot}` : 'none',
            animation: mission.derived_status === 'en_cours' ? 'pulse 2s infinite' : 'none',
            flexShrink: 0,
          }} />
          <div>
            <div style={{ color: ms.color, fontWeight: 700, fontSize: 13 }}>{ms.label}</div>
            <div style={{ color: '#8b949e', fontSize: 10 }}>
              {routes.filter((r) => r.mission_status === 'terminee').length}/{routes.length} routes ✓
            </div>
          </div>
        </div>

        {/* Distance */}
        <div style={{ textAlign: 'right' }}>
          <div style={{ color: '#2a9d8f', fontWeight: 700, fontSize: 15 }}>{mission.total_distance_km} km</div>
          <div style={{ color: '#8b949e', fontSize: 10 }}>{mission.computation_time_ms ?? '—'} ms calcul</div>
        </div>
      </div>

      {/* Expanded route rows */}
      {expanded && (
        <div>
          {/* Column headers */}
          <div style={{
            display: 'grid', gridTemplateColumns: '160px 1fr 140px 120px 100px',
            gap: 12, padding: '6px 16px',
            background: '#0d1117',
          }}>
            {['Véhicule', 'Chauffeur / Avancement', 'Distance', 'Statut', 'Action'].map((h) => (
              <span key={h} style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
                {h}
              </span>
            ))}
          </div>
          {routes.map((r) => (
            <RouteRow key={r.vehicle_id} route={r} trajetId={mission._id} onStatusChange={onRefresh} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MissionsPage() {
  const api = useAxiosPrivate();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [page,    setPage]    = useState(1);
  const [filter,  setFilter]  = useState('');   // derived_status filter (client-side)

  const fetchMissions = useCallback(async (p = page) => {
    setLoading(true);
    try {
      const { data: d } = await api.get('/api/missions', { params: { page: p, limit: 20 } });
      setData(d);
    } finally {
      setLoading(false);
    }
  }, [api, page]);

  useEffect(() => { fetchMissions(page); }, [page]);

  const missions    = (data?.data ?? []).filter((m) => !filter || m.derived_status === filter);
  const totalPages  = data?.totalPages ?? 1;

  // KPI counts from loaded page
  const all         = data?.data ?? [];
  const kpi = {
    total:    all.length,
    planifiee: all.filter((m) => m.derived_status === 'planifiee').length,
    en_cours:  all.filter((m) => m.derived_status === 'en_cours').length,
    terminee:  all.filter((m) => m.derived_status === 'terminee').length,
  };

  const btnStyle = (active, color) => ({
    background: active ? `${color}20` : 'transparent',
    border: `1px solid ${active ? color : '#30363d'}`,
    color: active ? color : '#8b949e',
    borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 12, fontWeight: 600,
  });

  return (
    <AppLayout>
      <div>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <FiAlertCircle size={22} style={{ color: '#e63946' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>
                Suivi des Missions
              </h2>
              <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>
                Vue opérationnelle — {data?.total ?? 0} mission(s) enregistrée(s)
              </p>
            </div>
          </div>
          <button onClick={() => fetchMissions(page)} style={btnStyle(false, '#8b949e')}>
            <FiRefreshCw size={13} style={{ marginRight: 5, animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Actualiser
          </button>
        </div>

        {/* KPI cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
          {[
            { label: 'Total',      value: data?.total ?? 0,  color: '#8b949e',  icon: '📋' },
            { label: 'Planifiées', value: kpi.planifiee,      color: '#8b949e',  icon: '🕐' },
            { label: 'En cours',   value: kpi.en_cours,       color: '#f4a261',  icon: '🚛' },
            { label: 'Terminées',  value: kpi.terminee,       color: '#2a9d8f',  icon: '✅' },
          ].map(({ label, value, color, icon }) => (
            <div key={label} style={{
              background: '#161b22', border: `1px solid ${color}30`, borderRadius: 10, padding: '14px 16px',
            }}>
              <div style={{ fontSize: 20, marginBottom: 6 }}>{icon}</div>
              <div style={{ color, fontWeight: 700, fontSize: 24 }}>{value}</div>
              <div style={{ color: '#8b949e', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {[
            { key: '',          label: 'Toutes',     color: '#8b949e' },
            { key: 'planifiee', label: 'Planifiées', color: '#8b949e' },
            { key: 'en_cours',  label: 'En cours',   color: '#f4a261' },
            { key: 'terminee',  label: 'Terminées',  color: '#2a9d8f' },
          ].map(({ key, label, color }) => (
            <button key={key} onClick={() => setFilter(key)} style={btnStyle(filter === key, color)}>
              {label}
            </button>
          ))}
        </div>

        {/* Mission list */}
        {loading && !data ? (
          <Spinner label="Chargement des missions…" />
        ) : missions.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#8b949e', padding: 60, fontSize: 14 }}>
            Aucune mission trouvée.
          </div>
        ) : (
          missions.map((m) => (
            <MissionCard key={m._id} mission={m} onRefresh={() => fetchMissions(page)} />
          ))
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 16 }}>
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
              style={{ ...btnStyle(false, '#8b949e'), opacity: page === 1 ? 0.4 : 1 }}>
              ‹ Préc.
            </button>
            <span style={{ color: '#8b949e', fontSize: 13 }}>
              Page {page} / {totalPages}
            </span>
            <button disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}
              style={{ ...btnStyle(false, '#8b949e'), opacity: page === totalPages ? 0.4 : 1 }}>
              Suiv. ›
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </AppLayout>
  );
}
