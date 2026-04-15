import AppLayout from '../components/AppLayout';
import KPICard from '../components/KPICard';
import { useStats, useHistory, useVilles } from '../hooks/useRouteQuery';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from 'recharts';
import {
  FiBarChart2, FiTruck, FiMap, FiCheckCircle, FiDownload,
  FiAlertTriangle, FiActivity,
} from 'react-icons/fi';

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_COLORS   = { OPTIMAL: '#2a9d8f', FEASIBLE: '#f4a261', INFEASIBLE: '#e63946', ERROR: '#8b949e' };
const VEHICLE_COLORS  = { camion: '#e63946', '4x4': '#f4a261', helicoptere: '#2a9d8f' };
const AID_COLORS      = { medical: '#e63946', food: '#f4a261', shelter: '#457b9d', search_rescue: '#e76f51', general: '#8b949e' };
const AID_LABELS      = { medical: '🏥 Médical', food: '🍞 Alimentaire', shelter: '⛺ Abri', search_rescue: '🆘 SAR', general: '📦 Général' };
const DESTR_COLORS    = ['#2a9d8f','#8ecae6','#f4a261','#e76f51','#e63946','#6d0b0b'];
const DESTR_LABELS    = ['Intact','Mineur','Modéré','Grave','Très grave','Total'];

const CARD  = { background: '#161b22', border: '1px solid #30363d', borderRadius: 10, padding: '16px' };
const TSTY  = { background: '#161b22', border: '1px solid #30363d', color: '#e6edf3', fontSize: 12, borderRadius: 6 };
const SLBL  = { color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 1, marginBottom: 10 };

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionLabel({ children }) {
  return <div style={SLBL}>{children}</div>;
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ ...TSTY, padding: '8px 12px' }}>
      <div style={{ marginBottom: 4, fontWeight: 600 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color }}>
          {p.name}&nbsp;: {p.value}
        </div>
      ))}
    </div>
  );
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: histData }  = useHistory({ limit: 100 });
  const { data: villes = [] } = useVilles();
  const trajets = histData?.data ?? [];

  // ── Chart: Trajets per day (last 14 days) ──────────────────────────────
  const last14 = (() => {
    const days = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days[d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })] = 0;
    }
    trajets.forEach((t) => {
      const k = new Date(t.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
      if (k in days) days[k]++;
    });
    return Object.entries(days).map(([date, count]) => ({ date, count }));
  })();

  // ── Chart: Solver status pie ───────────────────────────────────────────
  const statusPie = Object.entries(stats?.statusCounts ?? {})
    .map(([name, value]) => ({ name, value }));

  // ── Chart: Distance trend ──────────────────────────────────────────────
  const distLine = [...trajets]
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .slice(-15)
    .map((t, i) => ({
      idx: i + 1,
      distance: t.total_distance_km,
      score: parseFloat(t.objective_score?.toFixed(1)),
    }));

  // ── Chart: Vehicle type breakdown (from routes in last trajets) ────────
  const vehCounts = {};
  trajets.slice(0, 30).forEach((t) =>
    t.routes?.forEach((r) => {
      const k = r.vehicle_type ?? 'camion';
      vehCounts[k] = (vehCounts[k] ?? 0) + 1;
    })
  );
  const vehPie = Object.entries(vehCounts).map(([name, value]) => ({ name, value }));

  // ── Chart: Destruction level bar (from villes) ─────────────────────────
  const destructionBar = DESTR_LABELS.map((label, i) => ({
    label,
    count: villes.filter((v) => !v.isDepot && (v.destructionLevel ?? 0) === i).length,
    color: DESTR_COLORS[i],
  }));

  // ── Chart: Aid type radar ──────────────────────────────────────────────
  const aidRadar = Object.keys(AID_LABELS).map((key) => ({
    type: AID_LABELS[key].replace(/^\S+ /, ''),
    count: villes.filter((v) => v.aidType === key).length,
    demand: villes.filter((v) => v.aidType === key).reduce((s, v) => s + (v.demand ?? 0), 0),
  }));

  // ── Export CSV ─────────────────────────────────────────────────────────
  const exportCSV = () => {
    const rows = [
      ['Date','Statut','Véhicules','Distance (km)','Score objectif','Durée moy. (min)'],
      ...trajets.map((t) => [
        new Date(t.createdAt).toISOString(),
        t.solver_status,
        t.routes?.length ?? 0,
        t.total_distance_km,
        t.objective_score,
        t.routes?.length
          ? Math.round(t.routes.reduce((s, r) => s + r.duration_min, 0) / t.routes.length)
          : 0,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tsp_humanitaire_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
  };

  // ── Derived KPIs ───────────────────────────────────────────────────────
  const criticalZones  = villes.filter((v) => !v.isDepot && (v.destructionLevel ?? 0) >= 4).length;
  const heliRequired   = villes.filter((v) => v.requiresHelicopter).length;
  const totalDemand    = villes.filter((v) => !v.isDepot).reduce((s, v) => s + (v.demand ?? 0), 0);
  const avgDist        = trajets.length
    ? Math.round(trajets.reduce((s, t) => s + t.total_distance_km, 0) / trajets.length)
    : 0;

  return (
    <AppLayout>
      <div>
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FiBarChart2 size={20} style={{ color: '#e63946' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>Tableau de Bord — Opérations</h2>
              <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>Logistique humanitaire · Maroc</p>
            </div>
          </div>
          <button onClick={exportCSV}
            style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#161b22', border: '1px solid #30363d', borderRadius: 6, padding: '7px 14px', cursor: 'pointer', color: '#8b949e', fontSize: 12 }}>
            <FiDownload size={13} /> Export CSV
          </button>
        </div>

        {/* ── KPI row 1: Operations ──────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginBottom: 16 }}>
          <KPICard icon={FiCheckCircle} label="Trajets total"         value={statsLoading ? '…' : stats?.totalTrajets ?? 0}                          color="#2a9d8f" />
          <KPICard icon={FiTruck}       label="Aujourd'hui"           value={statsLoading ? '…' : stats?.trajetAujourdhui ?? 0}                        color="#e63946" />
          <KPICard icon={FiMap}         label="KM optimisés"          value={statsLoading ? '…' : Math.round(stats?.totalKmOptimises ?? 0)} unit="km"  color="#f4a261" />
          <KPICard icon={FiActivity}    label="Dist. moy./trajet"     value={avgDist} unit="km"                                                        color="#457b9d" />
        </div>

        {/* ── KPI row 2: Crisis state ────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
          <KPICard icon={FiAlertTriangle} label="Zones critiques (≥4)"  value={criticalZones}  color="#e63946" />
          <KPICard icon={FiMap}           label="Localités"             value={villes.filter((v) => !v.isDepot).length} color="#8b949e" />
          <KPICard icon={FiTruck}         label="Nécessitent hélico"    value={heliRequired}   color="#2a9d8f" />
          <KPICard icon={FiCheckCircle}   label="Demande totale"        value={totalDemand.toLocaleString()} unit="kg" color="#f4a261" />
        </div>

        {/* ── Row 1: Trajets/jour + Statuts ──────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, marginBottom: 14 }}>
          <div style={CARD}>
            <SectionLabel>OPTIMISATIONS — 14 DERNIERS JOURS</SectionLabel>
            <ResponsiveContainer width="100%" height={190}>
              <BarChart data={last14} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                <XAxis dataKey="date" tick={{ fill: '#8b949e', fontSize: 10 }} interval={1} />
                <YAxis tick={{ fill: '#8b949e', fontSize: 10 }} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" fill="#e63946" radius={[3,3,0,0]} name="Trajets" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={CARD}>
            <SectionLabel>RÉPARTITION STATUTS</SectionLabel>
            {statusPie.length === 0 ? (
              <div style={{ height: 190, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b949e', fontSize: 12 }}>Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={statusPie} cx="50%" cy="50%" outerRadius={70} dataKey="value"
                    label={({ name, percent }) => `${name} ${Math.round(percent * 100)}%`}
                    labelLine={{ stroke: '#30363d' }} style={{ fontSize: 10, fill: '#8b949e' }}>
                    {statusPie.map(({ name }) => (
                      <Cell key={name} fill={STATUS_COLORS[name] ?? '#8b949e'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TSTY} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Row 2: Distance trend + Vehicle types ─────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14, marginBottom: 14 }}>
          <div style={CARD}>
            <SectionLabel>DISTANCE & SCORE OBJECTIF — 15 DERNIERS TRAJETS</SectionLabel>
            <ResponsiveContainer width="100%" height={190}>
              <LineChart data={distLine} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                <XAxis dataKey="idx" tick={{ fill: '#8b949e', fontSize: 10 }} />
                <YAxis tick={{ fill: '#8b949e', fontSize: 10 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#8b949e' }} />
                <Line type="monotone" dataKey="distance" stroke="#2a9d8f" strokeWidth={2} dot={{ r: 3, fill: '#2a9d8f' }} name="Distance (km)" />
                <Line type="monotone" dataKey="score"    stroke="#f4a261" strokeWidth={2} dot={{ r: 3, fill: '#f4a261' }} name="Score Z" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div style={CARD}>
            <SectionLabel>TYPES DE VÉHICULES DÉPLOYÉS</SectionLabel>
            {vehPie.length === 0 ? (
              <div style={{ height: 190, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b949e', fontSize: 12 }}>Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={vehPie} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value"
                    label={({ name, percent }) => `${name} ${Math.round(percent * 100)}%`}
                    style={{ fontSize: 10, fill: '#8b949e' }}>
                    {vehPie.map(({ name }) => (
                      <Cell key={name} fill={VEHICLE_COLORS[name] ?? '#8b949e'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TSTY} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Row 3: Destruction levels + Aid type radar ────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div style={CARD}>
            <SectionLabel>NIVEAUX DE DESTRUCTION DES ZONES</SectionLabel>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={destructionBar} layout="vertical" margin={{ top: 0, right: 10, left: 60, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262d" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#8b949e', fontSize: 10 }} allowDecimals={false} />
                <YAxis type="category" dataKey="label" tick={{ fill: '#8b949e', fontSize: 10 }} />
                <Tooltip contentStyle={TSTY} />
                <Bar dataKey="count" radius={[0,3,3,0]} name="Zones" isAnimationActive>
                  {destructionBar.map((d) => (
                    <Cell key={d.label} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={CARD}>
            <SectionLabel>RÉPARTITION DES BESOINS PAR TYPE D'AIDE</SectionLabel>
            {aidRadar.every((d) => d.count === 0) ? (
              <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b949e', fontSize: 12 }}>Aucune donnée</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={aidRadar} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                  <PolarGrid stroke="#30363d" />
                  <PolarAngleAxis dataKey="type" tick={{ fill: '#8b949e', fontSize: 10 }} />
                  <Radar name="Zones" dataKey="count" stroke="#e63946" fill="#e63946" fillOpacity={0.25} />
                  <Radar name="Demande" dataKey="demand" stroke="#2a9d8f" fill="#2a9d8f" fillOpacity={0.15} />
                  <Legend wrapperStyle={{ fontSize: 11, color: '#8b949e' }} />
                  <Tooltip contentStyle={TSTY} />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>
    </AppLayout>
  );
}
