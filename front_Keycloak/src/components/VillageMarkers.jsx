import { CircleMarker, Marker, Popup, Tooltip } from 'react-leaflet';
import L from 'leaflet';

// ── Color helpers ─────────────────────────────────────────────────────────────
const DESTRUCTION_COLORS = ['#2a9d8f', '#8ecae6', '#f4a261', '#e76f51', '#e63946', '#6d0b0b'];
const AID_META = {
  medical:       { icon: '🏥', label: 'Médical' },
  food:          { icon: '🍞', label: 'Alimentaire' },
  shelter:       { icon: '⛺', label: 'Abri' },
  search_rescue: { icon: '🆘', label: 'Secours' },
  general:       { icon: '📦', label: 'Général' },
};
const DESTRUCTION_LABELS = ['Intact', 'Mineur', 'Modéré', 'Grave', 'Très grave', 'Total'];

const markerColor = (ville) => {
  if (ville.isDepot) return '#457b9d';
  return DESTRUCTION_COLORS[ville.destructionLevel ?? 0];
};

// SVG DivIcon for helicopter-required villages
const makeIcon = (color, helicopter) => L.divIcon({
  className: '',
  html: `<div style="
    width:${helicopter ? 22 : 16}px;
    height:${helicopter ? 22 : 16}px;
    background:${color};
    border:2.5px solid #0d1117;
    border-radius:${helicopter ? '4px' : '50%'};
    display:flex;
    align-items:center;
    justify-content:center;
    font-size:10px;
    box-shadow:0 0 6px ${color}88;
  ">${helicopter ? '🚁' : ''}</div>`,
  iconSize:   [helicopter ? 22 : 16, helicopter ? 22 : 16],
  iconAnchor: [helicopter ? 11 : 8,  helicopter ? 11 : 8],
});

const depotIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:28px; height:28px;
    background:#457b9d;
    border:3px solid #a8dadc;
    border-radius:6px;
    display:flex; align-items:center; justify-content:center;
    font-size:14px;
    box-shadow:0 0 10px #457b9d88;
  ">🏭</div>`,
  iconSize: [28, 28], iconAnchor: [14, 14],
});

// ── Component ─────────────────────────────────────────────────────────────────
export default function VillageMarkers({ villes = [], onSelect, highlightIds = [] }) {
  return villes.map((ville) => {
    const [lng, lat] = ville.location?.coordinates ?? [0, 0];
    const color  = markerColor(ville);
    const aid    = AID_META[ville.aidType] ?? AID_META.general;
    const dlvl   = ville.destructionLevel ?? 0;
    const isHighlighted = highlightIds.includes(ville._id);

    if (ville.isDepot) {
      return (
        <Marker key={ville._id} position={[lat, lng]} icon={depotIcon}
          eventHandlers={{ click: () => onSelect?.(ville) }}>
          <Tooltip direction="top" offset={[0, -14]} opacity={0.95}>
            <strong>🏭 {ville.nom}</strong><br />
            Dépôt logistique · Stock disponible
          </Tooltip>
          <Popup><PopupContent ville={ville} color={color} aid={aid} dlvl={dlvl} /></Popup>
        </Marker>
      );
    }

    const icon = makeIcon(
      isHighlighted ? '#fff' : color,
      ville.requiresHelicopter ?? false
    );

    return (
      <Marker key={ville._id} position={[lat, lng]} icon={icon}
        eventHandlers={{ click: () => onSelect?.(ville) }}>
        <Tooltip direction="top" offset={[0, -10]} opacity={0.95}>
          <span style={{ fontWeight: 700 }}>{aid.icon} {ville.nom}</span><br />
          Destruction&nbsp;: <span style={{ color }}>{DESTRUCTION_LABELS[dlvl]}</span>
          {ville.requiresHelicopter && <span> · 🚁 hélico requis</span>}
        </Tooltip>
        <Popup><PopupContent ville={ville} color={color} aid={aid} dlvl={dlvl} /></Popup>
      </Marker>
    );
  });
}

// ── Popup content ─────────────────────────────────────────────────────────────
function PopupContent({ ville, color, aid, dlvl }) {
  const tw = ville.timeWindow;
  const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`;

  return (
    <div style={{ minWidth: 200, fontFamily: 'monospace' }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8, borderBottom: '1px solid #eee', paddingBottom: 6 }}>
        {aid.icon} {ville.nom}
      </div>
      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        <tbody>
          <Row k="Type aide"     v={<span style={{ color: '#e63946', fontWeight: 700 }}>{aid.label}</span>} />
          <Row k="Demande d_i"   v={`${ville.demand} unités`} />
          <Row k="Priorité P_i" v={<span style={{ color, fontWeight: 700 }}>{ville.priority}/10</span>} />
          <Row k="Destruction"   v={
            <span style={{ color }}>
              {DESTRUCTION_LABELS[dlvl]} (niv. {dlvl}/5)
            </span>
          } />
          <Row k="Accessibilité R" v={
            <span>
              {Math.round((ville.accessibility ?? 1) * 100)}%
              {ville.requiresHelicopter && ' 🚁'}
            </span>
          } />
          {tw && (
            <Row k="Fenêtre [a,b]" v={`${toHHMM(tw.open)} – ${toHHMM(tw.close)}`} />
          )}
          <Row k="Population" v={(ville.population ?? 0).toLocaleString('fr-FR')} />
          {ville.lastSupplied && (
            <Row k="Dernier ravit." v={new Date(ville.lastSupplied).toLocaleDateString('fr-FR')} />
          )}
        </tbody>
      </table>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <tr>
      <td style={{ color: '#666', paddingRight: 8, paddingBottom: 3 }}>{k}</td>
      <td style={{ fontWeight: 500 }}>{v}</td>
    </tr>
  );
}
