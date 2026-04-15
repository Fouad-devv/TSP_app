import { useState, useEffect, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import AppLayout from '../components/AppLayout';
import useAxiosPrivate from '../api/useAxiosPrivate';
import useWindowWidth from '../hooks/useWindowWidth';
import Spinner from '../components/Spinner';
import {
  FiNavigation, FiPackage, FiClock, FiMapPin,
  FiAlertTriangle, FiRefreshCw, FiCheckCircle, FiCircle,
  FiPlay, FiFlag, FiMap, FiArrowLeft, FiArrowRight,
  FiArrowUp, FiCornerDownLeft, FiCornerDownRight, FiRotateCcw,
  FiExternalLink, FiRadio, FiCrosshair, FiChevronUp, FiChevronDown,
} from 'react-icons/fi';

// ── Constants ─────────────────────────────────────────────────────────────────
const AID_META = {
  medical:       { icon: '🏥', label: 'Médical',     color: '#e63946' },
  food:          { icon: '🍞', label: 'Alimentaire', color: '#f4a261' },
  shelter:       { icon: '⛺', label: 'Abri',        color: '#457b9d' },
  search_rescue: { icon: '🆘', label: 'SAR',         color: '#e76f51' },
  general:       { icon: '📦', label: 'Général',     color: '#8b949e' },
};
const VEH_META = {
  camion:      { icon: '🚚', color: '#e63946', label: 'Camion' },
  '4x4':       { icon: '🚙', color: '#f4a261', label: '4×4' },
  helicoptere: { icon: '🚁', color: '#2a9d8f', label: 'Hélicoptère' },
};
const STATUS_META = {
  planifiee: { label: 'Planifiée',  color: '#8b949e', bg: '#8b949e15' },
  en_cours:  { label: 'En cours',   color: '#f4a261', bg: '#f4a26115' },
  terminee:  { label: 'Terminée',   color: '#2a9d8f', bg: '#2a9d8f15' },
};
const DESTRUCTION_LABEL = ['Intact', 'Léger', 'Modéré', 'Sévère', 'Critique', 'Détruit'];
const DESTRUCTION_COLOR = ['#2a9d8f', '#8ecae6', '#f4a261', '#e76f51', '#e63946', '#6d0b0b'];

const toHHMM = (mins) => {
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}h${m}`;
};

// ── Map marker ────────────────────────────────────────────────────────────────
function makeStopIcon(color, label, isDepot, done) {
  const bg = done ? '#2a9d8f' : (isDepot ? '#457b9d' : color);
  const content = isDepot ? '🏭' : (done ? '✓' : label);
  const shape = isDepot ? 'border-radius:4px' : 'border-radius:50%';
  return L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;background:${bg};border:3px solid ${done ? '#2a9d8f' : '#fff'};${shape};
      display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;
      font-size:11px;box-shadow:0 2px 6px #0008;opacity:${done ? 0.7 : 1}">${content}</div>`,
    iconSize: [26, 26], iconAnchor: [13, 13],
  });
}

// ── Progress bar ──────────────────────────────────────────────────────────────
function ProgressBar({ done, total, color }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ color: '#8b949e', fontSize: 11 }}>{done} / {total} arrêts</span>
        <span style={{ color: pct === 100 ? '#2a9d8f' : color, fontWeight: 700, fontSize: 12 }}>{pct}%</span>
      </div>
      <div style={{ background: '#21262d', borderRadius: 4, height: 7, overflow: 'hidden' }}>
        <div style={{
          width: `${pct}%`, height: '100%',
          background: pct === 100 ? '#2a9d8f' : color,
          borderRadius: 4, transition: 'width 0.4s ease',
        }} />
      </div>
    </div>
  );
}

// ── Stop card ─────────────────────────────────────────────────────────────────
function StopCard({ stop, index, isDepot, vehColor, done, onToggle, busy, onMoveUp, onMoveDown, isFirst, isLast }) {
  if (isDepot) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
        background: '#0d1117', border: '1px solid #30363d', borderRadius: 8, marginBottom: 6,
      }}>
        <div style={{ width: 28, height: 28, background: '#457b9d', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>🏭</div>
        <div>
          <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13 }}>{stop.nom}</div>
          <div style={{ color: '#8b949e', fontSize: 11 }}>Dépôt de départ / retour</div>
        </div>
      </div>
    );
  }

  const aid  = AID_META[stop.aidType] ?? AID_META.general;
  const dlvl = stop.destructionLevel ?? 0;

  return (
    <div style={{
      background: done ? '#2a9d8f08' : '#161b22',
      border: `1px solid ${done ? '#2a9d8f40' : `${vehColor}30`}`,
      borderRadius: 8, marginBottom: 8, overflow: 'hidden',
      opacity: done ? 0.8 : 1, transition: 'all 0.2s',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
        borderBottom: '1px solid #21262d', background: done ? '#2a9d8f0a' : '#0d1117',
      }}>
        {/* Checkbox toggle */}
        <button
          onClick={onToggle}
          disabled={busy}
          title={done ? 'Marquer comme non livré' : 'Marquer comme livré'}
          style={{
            background: 'none', border: 'none', cursor: busy ? 'default' : 'pointer',
            color: done ? '#2a9d8f' : '#30363d', padding: 0, flexShrink: 0,
            transition: 'color 0.2s',
          }}
        >
          {done
            ? <FiCheckCircle size={22} style={{ color: '#2a9d8f' }} />
            : <FiCircle size={22} style={{ color: '#30363d' }} />}
        </button>

        {/* Index */}
        <div style={{
          width: 24, height: 24, background: done ? '#2a9d8f' : vehColor,
          borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 11, flexShrink: 0,
        }}>{done ? '✓' : index}</div>

        <div style={{ flex: 1 }}>
          <div style={{
            color: done ? '#8b949e' : '#e6edf3', fontWeight: 700, fontSize: 14,
            textDecoration: done ? 'line-through' : 'none',
          }}>
            {stop.nom}
            {stop.requiresHelicopter && <span style={{ marginLeft: 5, fontSize: 12 }}>🚁</span>}
          </div>
          <div style={{ color: '#8b949e', fontSize: 10 }}>{stop.lat?.toFixed(4)}, {stop.lng?.toFixed(4)}</div>
        </div>

        <span style={{
          background: `${aid.color}20`, color: aid.color, border: `1px solid ${aid.color}40`,
          borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 600,
        }}>{aid.icon} {aid.label}</span>

        {done && (
          <span style={{ background: '#2a9d8f20', color: '#2a9d8f', borderRadius: 4, padding: '2px 8px', fontSize: 10, fontWeight: 700 }}>
            LIVRÉ
          </span>
        )}

        {/* Reorder buttons — only when not done and callbacks provided */}
        {(onMoveUp || onMoveDown) && !done && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1, flexShrink: 0 }}>
            <button
              onClick={(e) => { e.stopPropagation(); onMoveUp?.(); }}
              disabled={isFirst}
              title="Monter"
              style={{
                background: 'none', border: 'none', padding: '2px 4px', cursor: isFirst ? 'default' : 'pointer',
                color: isFirst ? '#30363d' : '#8b949e', lineHeight: 1, borderRadius: 3,
              }}
            ><FiChevronUp size={13} /></button>
            <button
              onClick={(e) => { e.stopPropagation(); onMoveDown?.(); }}
              disabled={isLast}
              title="Descendre"
              style={{
                background: 'none', border: 'none', padding: '2px 4px', cursor: isLast ? 'default' : 'pointer',
                color: isLast ? '#30363d' : '#8b949e', lineHeight: 1, borderRadius: 3,
              }}
            ><FiChevronDown size={13} /></button>
          </div>
        )}
      </div>

      {/* Details — only when not done */}
      {!done && (
        <div style={{ padding: '10px 14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 0, marginBottom: 8 }}>
            <Detail icon="📦" label="Total livraison" value={`${(stop.demand ?? 0).toLocaleString()} kg`} />
            <Detail icon="⭐" label="Priorité"     value={`${stop.priority ?? 5}/10`}
              color={stop.priority >= 8 ? '#e63946' : stop.priority >= 5 ? '#f4a261' : '#8b949e'} />
            <Detail icon="🕐" label="Plage"
              value={`${toHHMM(stop.timeWindow?.open ?? 0)}–${toHHMM(stop.timeWindow?.close ?? 1440)}`} />
          </div>
          {stop.demands && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              {[
                { key: 'food',          icon: '🍞', label: 'Alimentaire' },
                { key: 'medical',       icon: '🏥', label: 'Médical' },
                { key: 'shelter',       icon: '🏠', label: 'Abri' },
                { key: 'search_rescue', icon: '🚨', label: 'Secours' },
                { key: 'general',       icon: '📦', label: 'Général' },
              ].map(({ key, icon, label }) => (
                <div key={key} style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 4, padding: '2px 7px', fontSize: 10, color: '#c9d1d9' }}>
                  {icon} {label}: <b>{(stop.demands[key] ?? 0).toLocaleString()} kg</b>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#8b949e', fontSize: 10 }}>Destruction :</span>
            <div style={{ display: 'flex', gap: 2 }}>
              {[0,1,2,3,4].map((i) => (
                <div key={i} style={{ width: 12, height: 4, borderRadius: 2, background: i < dlvl ? DESTRUCTION_COLOR[dlvl] : '#30363d' }} />
              ))}
            </div>
            <span style={{ color: DESTRUCTION_COLOR[dlvl], fontSize: 10, fontWeight: 600 }}>{DESTRUCTION_LABEL[dlvl]}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({ icon, label, value, color }) {
  return (
    <div>
      <div style={{ color: '#8b949e', fontSize: 10, textTransform: 'uppercase', marginBottom: 1 }}>{icon} {label}</div>
      <div style={{ color: color || '#e6edf3', fontSize: 12, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

// ── Navigation helpers ────────────────────────────────────────────────────────
const MANEUVER = {
  depart:       { Icon: FiArrowUp,         color: '#2a9d8f', label: 'Départ' },
  arrive:       { Icon: FiFlag,            color: '#2a9d8f', label: 'Arrivée' },
  turn: {
    left:         { Icon: FiArrowLeft,       color: '#e6edf3', label: 'Tourner à gauche' },
    right:        { Icon: FiArrowRight,      color: '#e6edf3', label: 'Tourner à droite' },
    straight:     { Icon: FiArrowUp,         color: '#e6edf3', label: 'Continuer tout droit' },
    'slight left':  { Icon: FiCornerDownLeft,  color: '#e6edf3', label: 'Légèrement à gauche' },
    'slight right': { Icon: FiCornerDownRight, color: '#e6edf3', label: 'Légèrement à droite' },
    'sharp left':   { Icon: FiCornerDownLeft,  color: '#e63946', label: 'Virage serré gauche' },
    'sharp right':  { Icon: FiCornerDownRight, color: '#e63946', label: 'Virage serré droite' },
    uturn:        { Icon: FiRotateCcw,       color: '#e63946', label: 'Demi-tour' },
  },
  roundabout:   { Icon: FiRotateCcw,       color: '#f4a261', label: 'Rond-point' },
  rotary:       { Icon: FiRotateCcw,       color: '#f4a261', label: 'Giratoire' },
  'new name':   { Icon: FiArrowUp,         color: '#8b949e', label: 'Continuer' },
  'end of road':{ Icon: FiArrowRight,      color: '#f4a261', label: 'Fin de route' },
  merge:        { Icon: FiArrowUp,         color: '#e6edf3', label: 'Fusionner' },
  'on ramp':    { Icon: FiArrowUp,         color: '#e6edf3', label: 'Bretelle d\'accès' },
  'off ramp':   { Icon: FiArrowRight,      color: '#e6edf3', label: 'Bretelle de sortie' },
  fork:         { Icon: FiArrowRight,      color: '#e6edf3', label: 'Bifurcation' },
  aerial:       { Icon: FiNavigation,      color: '#2a9d8f', label: 'Vol direct' },
};

function getManeuver(type, modifier) {
  if (type === 'turn' && MANEUVER.turn?.[modifier]) return MANEUVER.turn[modifier];
  return MANEUVER[type] ?? { Icon: FiArrowUp, color: '#8b949e', label: type };
}

function fmtDist(m) {
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${m} m`;
}
function fmtDur(s) {
  if (s < 60) return `${s} sec`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}min`;
  return `${m} min`;
}

// ── GPS Navigator (OSRM + Leaflet — no API key required) ─────────────────────

// Leaflet helper — pans map to GPS position
function GpsPanner({ pos }) {
  const map = useMap();
  useEffect(() => { if (pos) map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), 15)); }, [pos]);
  return null;
}

// Leaflet helper — fixes dark-tile / wrong-size issues caused by flex/grid
// layout shifts, off-screen mount (mobile scroll), and viewport resizes.
function MapInvalidator() {
  const map = useMap();

  // 1) Multiple staggered delays — catches slow flex/grid settling
  useEffect(() => {
    const timers = [80, 300, 700].map((ms) =>
      setTimeout(() => map.invalidateSize({ pan: false }), ms)
    );
    return () => timers.forEach(clearTimeout);
  }, [map]);

  // 2) ResizeObserver — fires whenever the container itself is resized
  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof ResizeObserver === 'undefined') return;
    let rafId;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    });
    ro.observe(container);
    return () => { ro.disconnect(); cancelAnimationFrame(rafId); };
  }, [map]);

  // 3) IntersectionObserver — fires when map scrolls into view (mobile stacked layout)
  useEffect(() => {
    const container = map.getContainer();
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) map.invalidateSize({ pan: false }); },
      { threshold: 0.05 }
    );
    io.observe(container);
    return () => io.disconnect();
  }, [map]);

  // 4) window resize fallback
  useEffect(() => {
    let rafId;
    const onResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(rafId); };
  }, [map]);

  return null;
}

// GPS dot icon
const GPS_ICON = L.divIcon({
  className: '',
  html: `<div style="width:18px;height:18px;background:#4285F4;border:3px solid #fff;
    border-radius:50%;box-shadow:0 0 0 4px #4285F440;animation:gps-pulse 1.5s infinite"></div>`,
  iconSize: [18, 18], iconAnchor: [9, 9],
});

// Build Google Maps deep-link (free — no API key)
function buildGoogleMapsUrl(stops) {
  const pts = stops.filter((s) => s.lat && s.lng);
  if (pts.length < 2) return null;
  const origin      = `${pts[0].lat},${pts[0].lng}`;
  const destination = `${pts[pts.length - 1].lat},${pts[pts.length - 1].lng}`;
  const waypoints   = pts.slice(1, -1).map((s) => `${s.lat},${s.lng}`).join('|');
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypoints ? `&waypoints=${waypoints}` : ''}&travelmode=driving`;
}

// OSRM + Leaflet GPS Navigator — 100% free, no API key
function OsrmNav({ stops, vehColor, doneSet, isHelicopter, api, trajetId, vehicleId }) {
  const watchRef = useRef(null);

  const [navData,    setNavData]    = useState(null);
  const [navLoading, setNavLoading] = useState(false);
  const [navError,   setNavError]   = useState(null);
  const [gpsPos,     setGpsPos]     = useState(null);
  const [gpsOn,      setGpsOn]      = useState(false);
  const [gpsError,   setGpsError]   = useState(null);
  const [stepIdx,    setStepIdx]    = useState(0);
  const [openLeg,    setOpenLeg]    = useState(0);

  // Fetch OSRM directions from backend
  const fetchDirections = useCallback(async () => {
    setNavLoading(true); setNavError(null); setNavData(null);
    try {
      const { data } = await api.get('/api/chauffeur/directions', {
        params: { trajet_id: trajetId, vehicle_id: vehicleId },
      });
      setNavData(data); setStepIdx(0); setOpenLeg(0);
    } catch (e) {
      setNavError(e.response?.data?.error || 'Impossible de charger l\'itinéraire.');
    } finally { setNavLoading(false); }
  }, [api, trajetId, vehicleId]);

  useEffect(() => { fetchDirections(); }, [fetchDirections]);

  // GPS tracking
  const startGPS = useCallback(() => {
    if (!navigator.geolocation) { setGpsError('Géolocalisation non supportée.'); return; }
    setGpsOn(true); setGpsError(null);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => setGpsPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => setGpsError(err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  }, []);

  const stopGPS = useCallback(() => {
    if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    setGpsOn(false); setGpsPos(null);
  }, []);

  useEffect(() => () => { if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current); }, []);

  // Flat step list across all legs
  const legs       = navData?.legs ?? [];
  const flatSteps  = legs.flatMap((leg, li) => leg.steps.map((step, si) => ({ li, si, step, leg })));
  const totalDist  = legs.reduce((s, l) => s + l.distance_m, 0);
  const totalDur   = legs.reduce((s, l) => s + l.duration_s, 0);
  const curStep    = flatSteps[stepIdx] ?? null;
  const isAerial   = navData?.mode === 'aerial';
  const gmUrl      = buildGoogleMapsUrl(stops);

  // Route polyline from OSRM geometry
  const routeCoords = navData?.geometry?.coordinates?.map(([lng, lat]) => [lat, lng]) ?? [];
  const mapCenter   = gpsPos ?? (stops.find((s) => s.lat) ? { lat: stops[0].lat, lng: stops[0].lng } : { lat: 31.791, lng: -7.092 });

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderRadius: 10, overflow: 'hidden', border: '1px solid #30363d' }}>

      {/* ── Top bar ── */}
      <div style={{ background: '#0d1117', padding: '10px 14px', borderBottom: '1px solid #21262d', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <FiNavigation size={15} style={{ color: '#2a9d8f' }} />
        <span style={{ color: '#e6edf3', fontWeight: 700, fontSize: 13 }}>Navigation GPS</span>
        {navData && !navLoading && (
          <div style={{ display: 'flex', gap: 14, marginLeft: 4 }}>
            <span style={{ color: '#2a9d8f', fontWeight: 700, fontSize: 12 }}>📏 {fmtDist(totalDist)}</span>
            <span style={{ color: '#f4a261', fontWeight: 700, fontSize: 12 }}>⏱ {fmtDur(totalDur)}</span>
            <span style={{ color: '#8b949e', fontSize: 12 }}>📍 {legs.length} étape(s)</span>
          </div>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {/* GPS toggle */}
          <button onClick={gpsOn ? stopGPS : startGPS} style={{
            background: gpsOn ? '#2a9d8f20' : '#21262d',
            border: `1px solid ${gpsOn ? '#2a9d8f' : '#30363d'}`,
            color: gpsOn ? '#2a9d8f' : '#8b949e',
            borderRadius: 7, padding: '5px 11px', cursor: 'pointer', fontSize: 12, fontWeight: 700,
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <FiCrosshair size={13} style={{ animation: gpsOn ? 'pulse 1.5s infinite' : 'none' }} />
            {gpsOn ? 'GPS actif' : 'GPS'}
          </button>
          {/* Open in Google Maps app */}
          {gmUrl && (
            <a href={gmUrl} target="_blank" rel="noreferrer" style={{
              background: '#34a853', color: '#fff', borderRadius: 7, padding: '5px 11px',
              fontWeight: 700, fontSize: 12, textDecoration: 'none',
              display: 'flex', alignItems: 'center', gap: 5,
            }}>
              <FiExternalLink size={12} /> Google Maps
            </a>
          )}
          {/* Refresh */}
          <button onClick={fetchDirections} style={{
            background: '#21262d', border: '1px solid #30363d', borderRadius: 7,
            color: '#8b949e', padding: '5px 10px', cursor: 'pointer',
          }}>
            <FiRefreshCw size={13} style={{ animation: navLoading ? 'spin 1s linear infinite' : 'none' }} />
          </button>
        </div>
      </div>

      {/* ── GPS error ── */}
      {gpsError && (
        <div style={{ background: '#e6394615', padding: '5px 14px', color: '#e63946', fontSize: 11, borderBottom: '1px solid #e6394630' }}>
          ⚠ GPS : {gpsError}
        </div>
      )}

      {/* ── Current step banner ── */}
      {curStep && !navLoading && (
        <div style={{ background: '#1c2333', borderBottom: '1px solid #30363d', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
            background: `${vehColor}20`, border: `2px solid ${vehColor}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
          }}>
            {maneuverEmoji(curStep.step.type, curStep.step.modifier)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {getManeuver(curStep.step.type, curStep.step.modifier).label}
              {curStep.step.name && <span style={{ color: '#a8dadc', fontWeight: 400 }}> — {curStep.step.name}</span>}
            </div>
            <div style={{ color: '#8b949e', fontSize: 12, marginTop: 2 }}>
              {fmtDist(curStep.step.distance_m)} · {fmtDur(curStep.step.duration_s)}
              {curStep.leg.to?.nom && <span> — vers <span style={{ color: '#a8dadc' }}>{curStep.leg.to.nom}</span></span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => setStepIdx((p) => Math.max(0, p - 1))} disabled={stepIdx === 0}
              style={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6, padding: '5px 12px', cursor: stepIdx === 0 ? 'default' : 'pointer', color: stepIdx === 0 ? '#30363d' : '#e6edf3', fontSize: 18, fontWeight: 700 }}>‹</button>
            <span style={{ color: '#8b949e', fontSize: 12, alignSelf: 'center' }}>{stepIdx + 1}/{flatSteps.length}</span>
            <button onClick={() => setStepIdx((p) => Math.min(flatSteps.length - 1, p + 1))} disabled={stepIdx === flatSteps.length - 1}
              style={{ background: '#21262d', border: '1px solid #30363d', borderRadius: 6, padding: '5px 12px', cursor: stepIdx === flatSteps.length - 1 ? 'default' : 'pointer', color: stepIdx === flatSteps.length - 1 ? '#30363d' : '#e6edf3', fontSize: 18, fontWeight: 700 }}>›</button>
          </div>
        </div>
      )}

      {/* ── Loading / error states ── */}
      {navLoading && (
        <div style={{ padding: 30, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <FiNavigation size={28} style={{ color: '#2a9d8f', animation: 'spin 1.5s linear infinite' }} />
          <span style={{ color: '#8b949e', fontSize: 13 }}>Calcul de l'itinéraire OSRM…</span>
        </div>
      )}
      {navError && !navLoading && (
        <div style={{ padding: '12px 16px', background: '#e6394615', borderBottom: '1px solid #e6394630', display: 'flex', alignItems: 'center', gap: 10 }}>
          <FiAlertTriangle size={16} style={{ color: '#e63946' }} />
          <span style={{ color: '#e63946', fontSize: 13 }}>{navError}</span>
          <button onClick={fetchDirections} style={{ marginLeft: 'auto', background: '#21262d', border: '1px solid #30363d', borderRadius: 6, color: '#8b949e', padding: '4px 12px', cursor: 'pointer', fontSize: 12 }}>Réessayer</button>
        </div>
      )}

      {/* ── Map (Leaflet + OpenStreetMap — free) ── */}
      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        <MapContainer
          center={[mapCenter.lat, mapCenter.lng]}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
          preferCanvas
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <MapInvalidator />

          {/* OSRM road geometry */}
          {routeCoords.length > 1 && (
            <Polyline
              key={'osrm_' + routeCoords.length}
              positions={routeCoords}
              pathOptions={{ color: vehColor, weight: 5, opacity: 0.9, dashArray: isAerial ? '10 6' : undefined }}
            />
          )}

          {/* Stop markers */}
          {stops.map((stop, i) => {
            if (!stop.lat || !stop.lng) return null;
            const stopIdx = stops.slice(0, i).filter((s) => !s.isDepot).length + 1;
            const isDone  = !stop.isDepot && doneSet.has(stop.id);
            return (
              <Marker key={stop.id ?? i} position={[stop.lat, stop.lng]}
                icon={makeStopIcon(vehColor, stopIdx, stop.isDepot, isDone)}>
                <Tooltip direction="top" permanent={false}><strong>{stop.nom}</strong>{isDone ? ' ✓' : ''}</Tooltip>
              </Marker>
            );
          })}

          {/* Live GPS dot */}
          {gpsPos && (
            <>
              <GpsPanner pos={gpsPos} />
              <Marker position={[gpsPos.lat, gpsPos.lng]} icon={GPS_ICON}>
                <Tooltip permanent>📍 Vous êtes ici</Tooltip>
              </Marker>
            </>
          )}
        </MapContainer>
      </div>

      {/* ── Legs / steps list ── */}
      {!navLoading && navData && (
        <div style={{ background: '#0d1117', borderTop: '1px solid #21262d', maxHeight: 200, overflowY: 'auto' }}>
          {legs.map((leg, li) => {
            const isOpen  = openLeg === li;
            const isDone  = doneSet.has(leg.to?.id);
            const legStepOffset = legs.slice(0, li).reduce((s, l) => s + l.steps.length, 0);
            return (
              <div key={li} style={{ borderBottom: '1px solid #161b22' }}>
                {/* Leg header */}
                <button onClick={() => setOpenLeg(isOpen ? -1 : li)} style={{
                  width: '100%', background: 'transparent', border: 'none', cursor: 'pointer',
                  padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left',
                }}>
                  <div style={{
                    width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                    background: isDone ? '#2a9d8f' : '#30363d',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#fff', fontWeight: 700, fontSize: 11,
                  }}>{isDone ? '✓' : li + 1}</div>
                  <div style={{ flex: 1 }}>
                    <span style={{ color: '#8b949e', fontSize: 11 }}>{leg.from?.nom ?? '—'}</span>
                    <span style={{ color: '#30363d', margin: '0 5px' }}>›</span>
                    <span style={{ color: isDone ? '#2a9d8f' : '#e6edf3', fontWeight: 700, fontSize: 12 }}>{leg.to?.nom ?? '—'}</span>
                    {leg.to?.isDepot && <span style={{ color: '#457b9d', fontSize: 10, marginLeft: 5 }}>🏭</span>}
                  </div>
                  <span style={{ color: '#8b949e', fontSize: 11 }}>{fmtDist(leg.distance_m)} · {fmtDur(leg.duration_s)}</span>
                  <span style={{ color: '#8b949e', fontSize: 14 }}>{isOpen ? '▾' : '▸'}</span>
                </button>

                {/* Steps */}
                {isOpen && (
                  <div style={{ background: '#0a0e14' }}>
                    {leg.steps.map((step, si) => {
                      const globalIdx = legStepOffset + si;
                      const isCur     = globalIdx === stepIdx;
                      const mn        = getManeuver(step.type, step.modifier);
                      const Icon      = mn.Icon;
                      return (
                        <button key={si} onClick={() => setStepIdx(globalIdx)} style={{
                          width: '100%', background: isCur ? '#1c2333' : 'transparent',
                          border: 'none', borderBottom: '1px solid #161b22', cursor: 'pointer',
                          padding: '8px 14px 8px 20px', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left',
                        }}>
                          <div style={{
                            width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                            background: isCur ? `${vehColor}25` : `${mn.color}12`,
                            border: `1px solid ${isCur ? vehColor : mn.color}40`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}>
                            <Icon size={13} style={{ color: isCur ? vehColor : mn.color }} />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ color: isCur ? '#e6edf3' : '#8b949e', fontSize: 12, fontWeight: isCur ? 700 : 400 }}>
                              {mn.label}
                              {step.name && <span style={{ color: isCur ? '#a8dadc' : '#484f58' }}> · {step.name}</span>}
                            </div>
                          </div>
                          {step.distance_m > 0 && (
                            <span style={{ color: '#8b949e', fontSize: 11, flexShrink: 0 }}>{fmtDist(step.distance_m)}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function maneuverEmoji(type, modifier) {
  if (!type || type === 'depart') return '🚩';
  if (type === 'arrive')          return '🏁';
  if (type === 'roundabout' || type === 'rotary') return '↻';
  if (type === 'aerial')          return '✈️';
  if (!modifier) return '↑';
  if (modifier.includes('left'))  return '←';
  if (modifier.includes('right')) return '→';
  if (modifier === 'uturn')       return '↩';
  return '↑';
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ChauffeurPage() {
  const api      = useAxiosPrivate();
  const winWidth = useWindowWidth();
  const isMobile = winWidth < 768;

  const [data,        setData]        = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState(null);
  const [activeRoute, setActiveRoute] = useState(0);
  const [savingStop,   setSavingStop]   = useState(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [showNav,      setShowNav]      = useState(false);

  // Local completed-stops state (Set of stop IDs), per route index
  const [completedMap, setCompletedMap] = useState({});   // { [routeIndex]: Set }
  // Local stop order state — allows driver to reorder stops manually
  const [stopsOrderMap, setStopsOrderMap] = useState({});  // { [routeIndex]: stop[] }

  const fetchMyRoute = useCallback(() => {
    setLoading(true);
    setError(null);
    api.get('/api/chauffeur/my-route')
      .then(({ data: d }) => {
        setData(d);
        setActiveRoute(0);
        // Initialise completedMap from server data
        const map = {};
        d.routes.forEach((r, i) => {
          map[i] = new Set(r.completed_stops ?? []);
        });
        setCompletedMap(map);
        // Initialise stopsOrderMap with server order
        const orderMap = {};
        d.routes.forEach((r, i) => { orderMap[i] = [...r.stops_detail]; });
        setStopsOrderMap(orderMap);
      })
      .catch((e) => setError(e.response?.data?.error || 'Erreur de chargement.'))
      .finally(() => setLoading(false));
  }, [api]);

  useEffect(() => { fetchMyRoute(); }, []);

  const openNavigation = () => {
    if (!data || !route) return;
    setShowNav(true);
  };

  const route   = data?.routes?.[activeRoute];
  const veh     = route ? VEH_META[route.vehicle_type] ?? VEH_META.camion : null;
  const doneSet = completedMap[activeRoute] ?? new Set();

  // Reordered stops (local state — driver can swap stop order manually)
  const stopsDetail = stopsOrderMap[activeRoute] ?? route?.stops_detail ?? [];

  const moveStop = useCallback((stopId, direction) => {
    setStopsOrderMap((prev) => {
      const stops = [...(prev[activeRoute] ?? route.stops_detail)];
      const nonDepotIdxs = stops.map((s, i) => (s.isDepot ? -1 : i)).filter((i) => i !== -1);
      const posInList = nonDepotIdxs.findIndex((i) => stops[i].id === stopId);
      if (posInList === -1) return prev;
      const swapPos = direction === 'up' ? posInList - 1 : posInList + 1;
      if (swapPos < 0 || swapPos >= nonDepotIdxs.length) return prev;
      const idxA = nonDepotIdxs[posInList];
      const idxB = nonDepotIdxs[swapPos];
      const newStops = [...stops];
      [newStops[idxA], newStops[idxB]] = [newStops[idxB], newStops[idxA]];
      return { ...prev, [activeRoute]: newStops };
    });
  }, [activeRoute, route]);

  const nonDepotStops = stopsDetail.filter((s) => !s.isDepot);
  const totalStops    = nonDepotStops.length;
  const doneCount     = nonDepotStops.filter((s) => doneSet.has(s.id)).length;
  const allDone       = totalStops > 0 && doneCount === totalStops;

  const missionStatus = route?.mission_status ?? 'planifiee';
  const sm = STATUS_META[missionStatus] ?? STATUS_META.planifiee;

  const mapCenter = route?.stops_detail?.find((s) => !s.isDepot && s.lat)
    ?? route?.stops_detail?.[0]
    ?? { lat: 31.791, lng: -7.092 };

  // ── Toggle a stop ──────────────────────────────────────────────────────────
  const toggleStop = async (stopId) => {
    if (!data || !route) return;
    setSavingStop(stopId);

    const newSet = new Set(doneSet);
    if (newSet.has(stopId)) newSet.delete(stopId);
    else newSet.add(stopId);

    // Optimistic update
    setCompletedMap((prev) => ({ ...prev, [activeRoute]: newSet }));

    try {
      await api.patch(
        `/api/missions/${data.trajet_id}/routes/${route.vehicle_id}/stops`,
        { completed_stops: [...newSet] }
      );
      // Refresh mission_status from server response
      fetchMyRoute();
    } catch {
      // Rollback
      setCompletedMap((prev) => ({ ...prev, [activeRoute]: doneSet }));
    } finally {
      setSavingStop(null);
    }
  };

  // ── Update route status ────────────────────────────────────────────────────
  const updateStatus = async (newStatus) => {
    if (!data || !route) return;
    setSavingStatus(true);
    try {
      await api.patch(
        `/api/missions/${data.trajet_id}/routes/${route.vehicle_id}/status`,
        { mission_status: newStatus }
      );
      fetchMyRoute();
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: 960, width: '100%' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <FiNavigation size={22} style={{ color: '#e63946' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>Ma Mission</h2>
              <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>Itinéraire · Arrêts · Avancement</p>
            </div>
          </div>
          <button onClick={fetchMyRoute} style={{
            background: '#161b22', border: '1px solid #30363d', borderRadius: 8,
            color: '#8b949e', padding: '8px 14px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6, fontSize: 13,
          }}>
            <FiRefreshCw size={14} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            Actualiser
          </button>
        </div>

        {loading && <Spinner label="Chargement de la mission…" size={48} padY={80} />}

        {error && !loading && (
          <div style={{ background: '#e6394620', border: '1px solid #e6394640', borderRadius: 10, padding: '24px', textAlign: 'center' }}>
            <FiAlertTriangle size={32} style={{ color: '#e63946', marginBottom: 10 }} />
            <div style={{ color: '#e63946', fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{error}</div>
            <div style={{ color: '#8b949e', fontSize: 13 }}>Aucune mission assignée. Contactez votre administrateur.</div>
          </div>
        )}

        {data && !loading && (
          <>
            {/* Summary bar */}
            <div style={{
              background: '#161b22', border: '1px solid #30363d', borderRadius: 10,
              padding: '14px 18px', marginBottom: 16,
              display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center',
            }}>
              <SummaryItem icon={<FiMapPin size={14} />} label="Distance" value={`${data.total_distance_km} km`} color="#2a9d8f" />
              <SummaryItem icon={<FiPackage size={14} />} label="Véhicules" value={`${data.routes.length}`} color="#f4a261" />
              <SummaryItem icon={<FiClock size={14} />} label="Mission créée"
                value={new Date(data.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                color="#8b949e" />
              <div style={{ marginLeft: 'auto' }}>
                <span style={{
                  background: data.solver_status === 'OPTIMAL' ? '#2a9d8f20' : '#f4a26120',
                  color:      data.solver_status === 'OPTIMAL' ? '#2a9d8f'   : '#f4a261',
                  border:     `1px solid ${data.solver_status === 'OPTIMAL' ? '#2a9d8f40' : '#f4a26140'}`,
                  borderRadius: 6, padding: '4px 12px', fontSize: 12, fontWeight: 700,
                }}>{data.solver_status}</span>
              </div>
            </div>

            {/* Route tabs */}
            {data.routes.length > 1 && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                {data.routes.map((r, i) => {
                  const vm   = VEH_META[r.vehicle_type] ?? VEH_META.camion;
                  const isActive = i === activeRoute;
                  return (
                    <button key={i} onClick={() => { setActiveRoute(i); setShowNav(false); }} style={{
                      background: isActive ? `${vm.color}20` : 'transparent',
                      border: `1px solid ${isActive ? vm.color : '#30363d'}`,
                      color: isActive ? vm.color : '#8b949e',
                      borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 13,
                    }}>
                      {vm.icon} {vm.label} {i + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {route && (
              <div style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '360px 1fr',
                gap: 16,
              }}>

                {/* ── Left panel ──────────────────────────────────────────── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

                  {/* Mission status + actions */}
                  <div style={{
                    background: sm.bg, border: `1px solid ${sm.color}40`, borderRadius: 10, padding: '14px 16px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div>
                        <div style={{ color: '#8b949e', fontSize: 10, textTransform: 'uppercase', marginBottom: 2 }}>Statut de la mission</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <div style={{
                            width: 8, height: 8, borderRadius: '50%', background: sm.color,
                            boxShadow: missionStatus === 'en_cours' ? `0 0 6px ${sm.color}` : 'none',
                            animation: missionStatus === 'en_cours' ? 'pulse 2s infinite' : 'none',
                          }} />
                          <span style={{ color: sm.color, fontWeight: 700, fontSize: 15 }}>{sm.label}</span>
                        </div>
                      </div>

                      {/* Status action buttons */}
                      {missionStatus === 'planifiee' && (
                        <button disabled={savingStatus} onClick={() => updateStatus('en_cours')} style={{
                          background: '#f4a261', border: 'none', color: '#fff',
                          borderRadius: 8, padding: '8px 16px', cursor: 'pointer',
                          fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6,
                        }}>
                          <FiPlay size={13} /> Démarrer
                        </button>
                      )}
                      {missionStatus === 'en_cours' && (
                        <button disabled={savingStatus || !allDone} onClick={() => updateStatus('terminee')}
                          title={!allDone ? 'Marquez tous les arrêts comme livrés avant de terminer' : ''}
                          style={{
                            background: allDone ? '#2a9d8f' : '#30363d', border: 'none', color: '#fff',
                            borderRadius: 8, padding: '8px 16px',
                            cursor: savingStatus || !allDone ? 'not-allowed' : 'pointer',
                            fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6,
                          }}>
                          <FiFlag size={13} /> Terminer
                        </button>
                      )}
                      {missionStatus === 'terminee' && (
                        <span style={{ color: '#2a9d8f', fontSize: 13, fontWeight: 700 }}>✓ Complétée</span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <ProgressBar done={doneCount} total={totalStops} color={veh.color} />

                    {allDone && missionStatus === 'en_cours' && (
                      <div style={{ color: '#2a9d8f', fontSize: 11, marginTop: 6, textAlign: 'center' }}>
                        Tous les arrêts sont livrés — vous pouvez terminer la mission.
                      </div>
                    )}
                  </div>

                  {/* Vehicle info */}
                  <div style={{
                    background: `${veh.color}12`, border: `1px solid ${veh.color}40`, borderRadius: 10, padding: '12px 14px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 20 }}>{veh.icon}</span>
                      <div>
                        <div style={{ color: veh.color, fontWeight: 700, fontSize: 14 }}>{veh.label}</div>
                        <div style={{ color: '#8b949e', fontSize: 11 }}>ID : {route.vehicle_id}</div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(4,1fr)', gap: 4 }}>
                      <MiniStat label="Distance" value={`${route.distance_km} km`} />
                      <MiniStat label="Durée" value={`${Math.round(route.duration_min)} min`} />
                      <MiniStat label="Arrêts" value={totalStops} />
                      <MiniStat label="Charge" value={`${route.total_demand.toLocaleString()} kg`} />
                    </div>
                  </div>

                  {/* Stop list */}
                  <div style={{ maxHeight: isMobile ? 'none' : 420, overflowY: isMobile ? 'visible' : 'auto', paddingRight: 2 }}>
                    {(() => {
                      const nonDepotList = stopsDetail.filter((s) => !s.isDepot);
                      return stopsDetail.map((stop, i) => {
                        const stopIndex   = stopsDetail.slice(0, i).filter((s) => !s.isDepot).length + 1;
                        const isDone      = !stop.isDepot && doneSet.has(stop.id);
                        const posInList   = stop.isDepot ? -1 : nonDepotList.findIndex((s) => s.id === stop.id);
                        const canReorder  = missionStatus !== 'terminee';
                        return (
                          <StopCard
                            key={stop.id}
                            stop={stop}
                            index={stop.isDepot ? null : stopIndex}
                            isDepot={stop.isDepot}
                            vehColor={veh.color}
                            done={isDone}
                            busy={savingStop === stop.id}
                            onToggle={() => !stop.isDepot && missionStatus !== 'terminee' && toggleStop(stop.id)}
                            onMoveUp={canReorder && !stop.isDepot ? () => moveStop(stop.id, 'up') : null}
                            onMoveDown={canReorder && !stop.isDepot ? () => moveStop(stop.id, 'down') : null}
                            isFirst={posInList === 0}
                            isLast={posInList === nonDepotList.length - 1}
                          />
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* ── Right: Map / Navigation panel ───────────────────────── */}
                <div style={{
                  display: 'flex', flexDirection: 'column', gap: 0,
                  height: isMobile ? '100svh' : 620,
                  position: isMobile ? 'sticky' : 'static',
                  top: isMobile ? 0 : 'auto',
                }}>

                  {/* Toggle buttons */}
                  <div style={{ display: 'flex', marginBottom: 8, gap: 8 }}>
                    <button onClick={() => setShowNav(false)} style={{
                      flex: 1, padding: '9px 0', borderRadius: 8, cursor: 'pointer',
                      border: `1px solid ${!showNav ? veh.color : '#30363d'}`,
                      background: !showNav ? `${veh.color}18` : 'transparent',
                      color: !showNav ? veh.color : '#8b949e',
                      fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    }}>
                      <FiMap size={15} /> Carte
                    </button>
                    <button onClick={openNavigation} style={{
                      flex: 1, padding: '9px 0', borderRadius: 8, cursor: 'pointer',
                      border: `1px solid ${showNav ? '#2a9d8f' : '#30363d'}`,
                      background: showNav ? '#2a9d8f18' : 'transparent',
                      color: showNav ? '#2a9d8f' : '#8b949e',
                      fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    }}>
                      <FiNavigation size={15} /> Itinéraire
                    </button>
                  </div>

                  {!showNav ? (
                    /* ── Map ── */
                    <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid #30363d', flex: 1 }}>
                      <MapContainer center={[mapCenter.lat, mapCenter.lng]} zoom={10}
                        style={{ height: '100%', width: '100%' }} preferCanvas>
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
                        <MapInvalidator />
                        {route.coords?.length > 1 && (
                          <Polyline
                            key={route.vehicle_id + '_' + route.coords.length}
                            positions={route.coords.map(([lat, lng]) => [lat, lng])}
                            pathOptions={{ color: veh.color, weight: 4, opacity: 0.85,
                              dashArray: route.vehicle_type === 'helicoptere' ? '8 6' : undefined }} />
                        )}
                        {stopsDetail.map((stop, i) => {
                          if (!stop.lat || !stop.lng) return null;
                          const stopIdx = stopsDetail.slice(0, i).filter((s) => !s.isDepot).length + 1;
                          const isDone  = !stop.isDepot && doneSet.has(stop.id);
                          const aid     = AID_META[stop.aidType] ?? AID_META.general;
                          return (
                            <Marker key={stop.id} position={[stop.lat, stop.lng]}
                              icon={makeStopIcon(veh.color, stopIdx, stop.isDepot, isDone)}>
                              <Tooltip permanent={false} direction="top">
                                <strong>{stop.nom}</strong>{isDone ? ' ✓' : ''}
                              </Tooltip>
                              <Popup>
                                <div style={{ minWidth: 170 }}>
                                  <strong>{stop.nom}</strong>
                                  {isDone && <span style={{ color: '#2a9d8f', marginLeft: 5 }}>✓ Livré</span>}
                                  {!stop.isDepot && (<>
                                    <div>Livraison : <b>{(stop.demand ?? 0).toLocaleString()} kg</b></div>
                                    <div>Priorité : <b>{stop.priority}/10</b></div>
                                    <div>Plage : {toHHMM(stop.timeWindow?.open ?? 0)} – {toHHMM(stop.timeWindow?.close ?? 1440)}</div>
                                    {stop.demands && (
                                      <div style={{ marginTop: 4, fontSize: 11 }}>
                                        🍞 {(stop.demands.food ?? 0).toLocaleString()} kg&nbsp;
                                        🏥 {(stop.demands.medical ?? 0).toLocaleString()} kg&nbsp;
                                        🏠 {(stop.demands.shelter ?? 0).toLocaleString()} kg
                                      </div>
                                    )}
                                  </>)}
                                </div>
                              </Popup>
                            </Marker>
                          );
                        })}
                      </MapContainer>
                    </div>
                  ) : (
                    /* ── OSRM GPS Navigation ── */
                    <OsrmNav
                      stops={stopsDetail}
                      vehColor={veh.color}
                      doneSet={doneSet}
                      isHelicopter={route.vehicle_type === 'helicoptere'}
                      api={api}
                      trajetId={data.trajet_id}
                      vehicleId={route.vehicle_id}
                    />
                  )}
                </div>

              </div>
            )}
          </>
        )}
      </div>
      <style>{`
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
      `}</style>
    </AppLayout>
  );
}

function SummaryItem({ icon, label, value, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ color }}>{icon}</span>
      <div>
        <div style={{ color: '#8b949e', fontSize: 10, textTransform: 'uppercase' }}>{label}</div>
        <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 14 }}>{value}</div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div>
      <div style={{ color: '#8b949e', fontSize: 9 }}>{label}</div>
      <div style={{ color: '#e6edf3', fontWeight: 700, fontSize: 12 }}>{value}</div>
    </div>
  );
}
