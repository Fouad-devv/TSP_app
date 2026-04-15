import { useNavigate } from 'react-router-dom';
import { FiShield, FiArrowLeft } from 'react-icons/fi';

export default function Unauthorized() {
  const navigate = useNavigate();
  return (
    <div style={{ height: '100vh', background: '#0d1117', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', maxWidth: 400 }}>
        <FiShield size={52} style={{ color: '#e63946', marginBottom: 16 }} />
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e6edf3', marginBottom: 8 }}>Accès refusé</h1>
        <p style={{ color: '#8b949e', fontSize: 14, marginBottom: 24 }}>
          Vous ne disposez pas des droits nécessaires pour accéder à cette page.
        </p>
        <button
          onClick={() => navigate('/home')}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#e63946', color: '#fff', border: 'none',
            borderRadius: 6, padding: '10px 20px', cursor: 'pointer', fontWeight: 600,
          }}
        >
          <FiArrowLeft size={16} /> Retour à l'accueil
        </button>
      </div>
    </div>
  );
}
