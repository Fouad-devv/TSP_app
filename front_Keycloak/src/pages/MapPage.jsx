import { useState, useEffect } from 'react';
import AppLayout from '../components/AppLayout';
import MapView from '../components/MapView';
import { useVilles } from '../hooks/useRouteQuery';
import useAppStore from '../store/useAppStore';
import useBlockedRoutes from '../hooks/useBlockedRoutes';
import useWindowWidth from '../hooks/useWindowWidth';
import { FiInfo, FiLayers, FiX, FiAlertTriangle } from 'react-icons/fi';
import Spinner from '../components/Spinner';

// ── Constants ─────────────────────────────────────────────────────────────────
const VEHICLE_META = {
  camion:      { icon: '🚚', label: 'Camion',      color: '#e63946' },
  '4x4':       { icon: '🚙', label: '4×4',         color: '#f4a261' },
  helicoptere: { icon: '🚁', label: 'Hélicoptère', color: '#2a9d8f' },
};
const DESTRUCTION_COLORS = ['#2a9d8f','#8ecae6','#f4a261','#e76f51','#e63946','#6d0b0b'];
const DESTRUCTION_LABELS = ['Intact','Mineur','Modéré','Grave','Très grave','Total'];
const AID_META = {
  medical:       { icon: '🏥', label: 'Médical' },
  food:          { icon: '🍞', label: 'Alimentaire' },
  shelter:       { icon: '⛺', label: 'Abri' },
  search_rescue: { icon: '🆘', label: 'Secours' },
  general:       { icon: '📦', label: 'Général' },
};

const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`;

// ── Sub-components ────────────────────────────────────────────────────────────
function RoutePanel({ routes, villes, onSelectRoute, selectedRouteId, isMobile }) {
  if (!routes.length) return null;
  const villeMap = Object.fromEntries(villes.map((v) => [v._id, v]));

  return (
    <div style={{
      width: isMobile ? '100%' : 300,
      maxHeight: isMobile ? 380 : undefined,
      background: '#161b22', border: '1px solid #30363d',
      borderRadius: 10, overflow: 'hidden', display: 'flex', flexDirection: 'column',
      flexShrink: 0,
    }}>
      <div style={{ padding: '12px 14px', borderBottom: '1px solid #30363d', background: '#0d1117' }}>
        <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13 }}>Itinéraires</div>
        <div style={{ color: '#8b949e', fontSize: 11 }}>{routes.length} véhicule(s) déployé(s)</div>
      </div>
      <div style={{ overflow: 'auto', flex: 1 }}>
        {routes.map((route) => {
          const meta = VEHICLE_META[route.vehicle_type] ?? VEHICLE_META.camion;
          const isSelected = selectedRouteId === route.vehicle_id;
          const stops = route.stops?.slice(1, -1) ?? [];  // strip depot at start/end

          return (
            <div key={route.vehicle_id}
              onClick={() => onSelectRoute(isSelected ? null : route.vehicle_id)}
              style={{
                borderBottom: '1px solid #21262d',
                padding: '10px 14px',
                cursor: 'pointer',
                background: isSelected ? `${meta.color}15` : 'transparent',
                borderLeft: isSelected ? `3px solid ${meta.color}` : '3px solid transparent',
              }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{
                    background: `${meta.color}22`, color: meta.color,
                    border: `1px solid ${meta.color}`,
                    borderRadius: 4, padding: '1px 6px', fontSize: 11, fontWeight: 700,
                  }}>
                    {meta.icon} {meta.label}
                  </span>
                </div>
                <span style={{ color: '#8b949e', fontSize: 10 }}>{route.vehicle_id}</span>
              </div>

              {/* Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 6 }}>
                <Stat label="Distance" value={`${route.distance_km} km`} color={meta.color} />
                <Stat label="Durée" value={`${Math.round(route.duration_min)} min`} />
                <Stat label="Demande" value={`${route.total_demand.toLocaleString()} kg`} />
                {(route.tardiness_penalty ?? 0) > 0 && (
                  <Stat label="Retard" value={route.tardiness_penalty} color="#e63946" />
                )}
              </div>

              {/* Stop list — shown when selected */}
              {isSelected && stops.length > 0 && (
                <div style={{ borderTop: '1px solid #30363d', paddingTop: 8, marginTop: 4 }}>
                  {stops.map((stopId, i) => {
                    const v = villeMap[stopId];
                    if (!v) return null;
                    const aid = AID_META[v.aidType] ?? AID_META.general;
                    const dlvl = v.destructionLevel ?? 0;
                    return (
                      <div key={stopId} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                        <span style={{
                          width: 18, height: 18, background: DESTRUCTION_COLORS[dlvl],
                          borderRadius: 3, display: 'flex', alignItems: 'center',
                          justifyContent: 'center', fontSize: 9, color: '#fff', fontWeight: 700,
                          flexShrink: 0,
                        }}>{i + 1}</span>
                        <span style={{ fontSize: 12 }}>{aid.icon}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ color: '#e6edf3', fontSize: 11, fontWeight: 600 }}>{v.nom}</div>
                          <div style={{ color: '#8b949e', fontSize: 10 }}>
                            {(v.demand ?? 0).toLocaleString()} kg · P:{v.priority}/10 · [{toHHMM(v.timeWindow?.open ?? 0)}–{toHHMM(v.timeWindow?.close ?? 1440)}]
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div>
      <div style={{ color: '#8b949e', fontSize: 9, textTransform: 'uppercase' }}>{label}</div>
      <div style={{ color: color ?? '#e6edf3', fontWeight: 600, fontSize: 12 }}>{value}</div>
    </div>
  );
}

function Legend({ hasRoutes, blockedCount }) {
  return (
    <div style={{
      position: 'absolute', bottom: 12, left: 12, zIndex: 1000,
      background: '#161b22ee', border: '1px solid #30363d',
      borderRadius: 8, padding: '10px 14px', minWidth: 170,
    }}>
      <div style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 1, marginBottom: 6 }}>LÉGENDE</div>

      <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4, marginTop: 2 }}>NIVEAU DE DESTRUCTION</div>
      {[0,1,2,3,4,5].map((d) => (
        <div key={d} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', background: DESTRUCTION_COLORS[d], flexShrink: 0 }} />
          <span style={{ color: '#e6edf3', fontSize: 10 }}>Niv.{d} — {DESTRUCTION_LABELS[d]}</span>
        </div>
      ))}

      <div style={{ height: 1, background: '#30363d', margin: '8px 0' }} />
      <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>DÉPÔT</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <div style={{ width: 10, height: 10, borderRadius: 2, background: '#457b9d', flexShrink: 0 }} />
        <span style={{ color: '#e6edf3', fontSize: 10 }}>Base logistique</span>
      </div>

      {blockedCount > 0 && (
        <>
          <div style={{ height: 1, background: '#30363d', margin: '8px 0' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
            <div style={{ width: 22, height: 3, background: '#e63946', borderRadius: 2, flexShrink: 0, backgroundImage: 'repeating-linear-gradient(90deg,#e63946 0,#e63946 6px,transparent 6px,transparent 10px)' }} />
            <span style={{ color: '#e63946', fontSize: 10 }}>⛔ Axe bloqué ({blockedCount})</span>
          </div>
        </>
      )}

      {hasRoutes && (
        <>
          <div style={{ height: 1, background: '#30363d', margin: '8px 0' }} />
          <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>VÉHICULES</div>
          {Object.values(VEHICLE_META).map((m) => (
            <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
              <div style={{ width: 22, height: 3, background: m.color, borderRadius: 2, flexShrink: 0 }} />
              <span style={{ color: '#e6edf3', fontSize: 10 }}>{m.icon} {m.label}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MapPage() {
  const { data: villes = [], isLoading } = useVilles();
  const { activeRoute, clearActiveRoute } = useAppStore();
  const { routes: blockedRoutes, fetchRoutes: fetchBlocked } = useBlockedRoutes();
  const [selectedVille, setSelectedVille] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const width    = useWindowWidth();
  const isMobile = width < 768;

  useEffect(() => { fetchBlocked(); }, []);

  const routes = activeRoute?.routes ?? [];

  // Highlight stops of selected route on map
  const highlightIds = selectedRouteId
    ? (routes.find((r) => r.vehicle_id === selectedRouteId)?.stops ?? [])
    : [];

  // Total summary stats
  const totalDemand  = villes.filter((v) => !v.isDepot).reduce((s, v) => s + (v.demand ?? 0), 0);
  const coveredDemand = routes.reduce((s, r) => s + (r.total_demand ?? 0), 0);
  const criticalZones = villes.filter((v) => !v.isDepot && (v.destructionLevel ?? 0) >= 4).length;

  return (
    <AppLayout>
      <div style={{ display: 'flex', flexDirection: 'column', height: isMobile ? 'auto' : 'calc(100vh - 56px - 40px)', gap: 12 }}>

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FiLayers size={20} style={{ color: '#e63946' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>Carte Opérationnelle</h2>
              <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>
                {isLoading ? 'Chargement…' : `${villes.length} localités · ${criticalZones} zones critiques`}
                {routes.length > 0 && ` · ${routes.length} itinéraires actifs`}
              </p>
            </div>
          </div>

          {/* Summary bar when route is active */}
          {routes.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div className="map-summary-bar" style={{ display: 'flex', gap: 12 }}>
                <SummaryBadge icon="📏" label="Distance" value={`${activeRoute.total_distance_km} km`} color="#2a9d8f" />
                {activeRoute.makespan_min != null && (
                  <SummaryBadge icon="⏱" label="Makespan" value={`${Math.round(activeRoute.makespan_min)} min`} color="#f4a261" />
                )}
                <SummaryBadge icon="🚛" label="Véhicules" value={`${routes.length}`} color="#e63946" />
                <SummaryBadge icon="📦" label="Couverture" value={`${Math.round(coveredDemand/Math.max(totalDemand,1)*100)}%`} color="#a8dadc" />
                <SummaryBadge icon="⚙️" label="Statut" value={activeRoute.solver_status} color={activeRoute.solver_status === 'OPTIMAL' ? '#2a9d8f' : '#f4a261'} />
              </div>
              <button onClick={() => { clearActiveRoute(); setSelectedRouteId(null); }}
                title="Effacer les itinéraires"
                style={{ background: '#30363d', border: 'none', borderRadius: 6, padding: '5px 10px', cursor: 'pointer', color: '#8b949e' }}>
                <FiX size={14} />
              </button>
            </div>
          )}
        </div>

        {/* ── Map + Side panel ─────────────────────────────────────────────── */}
        <div style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: 12,
          flex: isMobile ? 'none' : 1,
          minHeight: 0,
        }}>

          {/* Map */}
          <div style={{
            position: 'relative',
            flex: isMobile ? 'none' : 1,
            height: isMobile ? 'calc(100svh - 160px)' : undefined,
          }}>
            {isLoading ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#161b22', borderRadius: 8 }}>
                <Spinner label="Chargement de la carte…" padY={0} />
              </div>
            ) : (
              <MapView
                villes={villes}
                routes={routes}
                blockedRoutes={blockedRoutes}
                height={isMobile ? 'calc(100svh - 160px)' : '100%'}
                onVilleSelect={setSelectedVille}
                highlightIds={highlightIds}
              />
            )}
            <Legend hasRoutes={routes.length > 0} blockedCount={blockedRoutes.filter((r) => r.active).length} />
          </div>

          {/* Route detail panel */}
          {routes.length > 0 && (
            <RoutePanel
              routes={routes}
              villes={villes}
              onSelectRoute={setSelectedRouteId}
              selectedRouteId={selectedRouteId}
              isMobile={isMobile}
            />
          )}
        </div>

        {/* ── Selected ville info bar ──────────────────────────────────────── */}
        {selectedVille && (
          <div style={{
            background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
            padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          }}>
            <FiInfo size={16} style={{ color: '#e63946', flexShrink: 0 }} />
            <span style={{ color: '#e6edf3', fontSize: 13, fontWeight: 700 }}>
              {(AID_META[selectedVille.aidType] ?? AID_META.general).icon} {selectedVille.nom}
            </span>
            <span style={{ color: '#8b949e', fontSize: 12 }}>
              Livraison&nbsp;: {(selectedVille.demand ?? 0).toLocaleString()} kg &nbsp;·&nbsp;
              Priorité&nbsp;: {selectedVille.priority}/10 &nbsp;·&nbsp;
              Destruction&nbsp;: {DESTRUCTION_LABELS[selectedVille.destructionLevel ?? 0]} &nbsp;·&nbsp;
              Accessibilité&nbsp;: {Math.round((selectedVille.accessibility ?? 1) * 100)}%
              {selectedVille.requiresHelicopter && ' · 🚁 Hélicoptère requis'}
            </span>
            {selectedVille.demands && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                {[
                  { key: 'food',          icon: '🍞', label: 'Alimentaire' },
                  { key: 'medical',       icon: '🏥', label: 'Médical' },
                  { key: 'shelter',       icon: '🏠', label: 'Abri' },
                  { key: 'search_rescue', icon: '🚨', label: 'Secours' },
                  { key: 'general',       icon: '📦', label: 'Général' },
                ].map(({ key, icon, label }) => (
                  <span key={key} style={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 4, padding: '1px 6px', fontSize: 11, color: '#c9d1d9' }}>
                    {icon} {label}: <b>{(selectedVille.demands[key] ?? 0).toLocaleString()} kg</b>
                  </span>
                ))}
              </div>
            )}
            <button onClick={() => setSelectedVille(null)}
              style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: 18 }}>×</button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function SummaryBadge({ icon, label, value, color }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ color: '#8b949e', fontSize: 9, textTransform: 'uppercase' }}>{icon} {label}</div>
      <div style={{ color, fontWeight: 700, fontSize: 13 }}>{value}</div>
    </div>
  );
}
