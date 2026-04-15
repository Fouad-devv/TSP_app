/**
 * Reusable loading spinner.
 * Props:
 *   label  — optional text shown below the spinner (default: none)
 *   size   — spinner diameter in px (default: 40)
 *   color  — accent color (default: '#f4a261')
 *   padY   — vertical padding wrapper (default: 60)
 *   inline — if true, renders inline (no padding wrapper)
 */
export default function Spinner({ label, size = 40, color = '#f4a261', padY = 60, inline = false }) {
  const ring = (
    <div style={{
      width: size,
      height: size,
      border: `${Math.max(3, Math.round(size / 10))}px solid #30363d`,
      borderTop: `${Math.max(3, Math.round(size / 10))}px solid ${color}`,
      borderRadius: '50%',
      animation: 'sp-spin 0.8s linear infinite',
      flexShrink: 0,
    }} />
  );

  if (inline) {
    return (
      <>
        {ring}
        <style>{`@keyframes sp-spin { to { transform: rotate(360deg); } }`}</style>
      </>
    );
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: `${padY}px 0`,
      gap: 14,
    }}>
      {ring}
      {label && <span style={{ color: '#8b949e', fontSize: 13 }}>{label}</span>}
      <style>{`@keyframes sp-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
