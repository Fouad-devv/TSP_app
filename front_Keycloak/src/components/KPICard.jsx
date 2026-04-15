export default function KPICard({ icon: Icon, label, value, unit = '', color = '#e63946', trend }) {
  return (
    <div
      style={{
        background: '#161b22',
        border: '1px solid #30363d',
        borderRadius: 10,
        padding: '16px 20px',
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <span style={{ color: '#8b949e', fontSize: 13 }}>{label}</span>
        {Icon && <Icon size={18} style={{ color }} />}
      </div>
      <div className="flex items-end gap-2">
        <span style={{ fontSize: 28, fontWeight: 700, color: '#e6edf3', lineHeight: 1 }}>
          {value ?? '—'}
        </span>
        {unit && <span style={{ color: '#8b949e', fontSize: 13, marginBottom: 2 }}>{unit}</span>}
      </div>
      {trend !== undefined && (
        <div style={{ color: trend >= 0 ? '#2a9d8f' : '#e63946', fontSize: 12, marginTop: 6 }}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% vs hier
        </div>
      )}
    </div>
  );
}
