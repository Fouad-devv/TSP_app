import { Polyline, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';

// Colors per vehicle type matching the model
const VEHICLE_COLORS = {
  camion:      '#e63946',
  '4x4':       '#f4a261',
  helicoptere: '#2a9d8f',
};
// Fallback by index
const FALLBACK_COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#a8dadc', '#457b9d', '#c77dff'];

const VEHICLE_META = {
  camion:      { icon: '🚚', label: 'Camion',       dash: undefined, weight: 4 },
  '4x4':       { icon: '🚙', label: '4×4',          dash: '8 4',     weight: 3 },
  helicoptere: { icon: '🚁', label: 'Hélicoptère',  dash: '4 6',     weight: 2 },
};

function midpoint(coords) {
  if (!coords?.length) return [0, 0];
  const mid = Math.floor(coords.length / 2);
  return coords[mid];
}

function midpointIcon(icon, color) {
  return L.divIcon({
    className: '',
    html: `<div style="
      background:${color};
      border:2px solid #0d1117;
      border-radius:50%;
      width:24px; height:24px;
      display:flex; align-items:center; justify-content:center;
      font-size:13px;
      box-shadow:0 0 8px ${color}88;
      pointer-events:none;
    ">${icon}</div>`,
    iconSize: [24, 24], iconAnchor: [12, 12],
  });
}

/**
 * Renders one polyline per vehicle route, colored and styled by vehicle type.
 * Props:
 *   routes  — array of route objects from solver response
 *   loading — dashed style while computing
 */
export default function RoutePolyLines({ routes = [], loading = false }) {
  if (!routes.length) return null;

  return routes.flatMap((route, idx) => {
    const vtype  = route.vehicle_type ?? 'camion';
    const color  = VEHICLE_COLORS[vtype] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
    const meta   = VEHICLE_META[vtype] ?? VEHICLE_META.camion;
    const mid    = midpoint(route.coords);

    const elements = [
      <Polyline
        key={`route-${route.vehicle_id}`}
        positions={route.coords}
        pathOptions={{
          color,
          weight:    loading ? 2 : meta.weight,
          opacity:   loading ? 0.4 : 0.88,
          dashArray: loading ? '6 4' : meta.dash,
        }}
      >
        <Tooltip sticky>
          <div style={{ fontSize: 12, lineHeight: 1.6 }}>
            <strong style={{ color }}>{meta.icon} {meta.label} — {route.vehicle_id}</strong><br />
            {route.stops?.length - 2 ?? 0} zone(s) · {route.distance_km} km<br />
            Durée&nbsp;: {Math.round(route.duration_min)} min<br />
            Demande&nbsp;: {route.total_demand} u.<br />
            {(route.tardiness_penalty ?? 0) > 0 && (
              <>Retard&nbsp;: <span style={{ color: '#e63946' }}>{route.tardiness_penalty}</span></>
            )}
          </div>
        </Tooltip>
      </Polyline>,
    ];

    // Midpoint vehicle-type icon marker
    if (mid[0] !== 0 && !loading) {
      elements.push(
        <Marker
          key={`icon-${route.vehicle_id}`}
          position={mid}
          icon={midpointIcon(meta.icon, color)}
          interactive={false}
        />
      );
    }

    return elements;
  });
}
