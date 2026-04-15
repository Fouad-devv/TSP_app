import { Polyline, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';

function blockedIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:26px; height:26px;
      background:#e63946;
      border:2px solid #fff;
      border-radius:4px;
      display:flex; align-items:center; justify-content:center;
      font-size:14px;
      box-shadow:0 2px 8px #e6394688;
      pointer-events:none;
    ">⛔</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

/**
 * Renders blocked route arcs on the map as red dashed lines.
 * Props:
 *   blockedRoutes — array from GET /api/blocked-routes (populated with lat/lng)
 */
export default function BlockedRouteLayer({ blockedRoutes = [] }) {
  const active = blockedRoutes.filter(
    (r) => r.active &&
      r.from_ville?.lat != null && r.from_ville?.lng != null &&
      r.to_ville?.lat   != null && r.to_ville?.lng   != null
  );

  if (!active.length) return null;

  return active.flatMap((r) => {
    const from = [r.from_ville.lat, r.from_ville.lng];
    const to   = [r.to_ville.lat,   r.to_ville.lng];
    const mid  = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

    return [
      <Polyline
        key={`blocked-line-${r._id}`}
        positions={[from, to]}
        pathOptions={{
          color: '#e63946',
          weight: 3,
          opacity: 0.9,
          dashArray: '10 6',
        }}
      >
        <Tooltip sticky>
          <div style={{ fontSize: 12, lineHeight: 1.6 }}>
            <strong style={{ color: '#e63946' }}>⛔ Axe bloqué</strong><br />
            {r.from_ville.nom} → {r.to_ville.nom}
            {r.bidirectional && <><br /><em style={{ color: '#8b949e' }}>Bidirectionnel</em></>}
            {r.reason && <><br />{r.reason}</>}
          </div>
        </Tooltip>
      </Polyline>,

      <Marker
        key={`blocked-icon-${r._id}`}
        position={mid}
        icon={blockedIcon()}
        interactive={false}
      />,
    ];
  });
}
