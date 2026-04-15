import { useNavigate } from 'react-router-dom';
import { useKeycloak } from '@react-keycloak/web';
import AppLayout from '../../components/AppLayout';
import { FiMap, FiCpu, FiBarChart2, FiClock } from 'react-icons/fi';

export const Home = () => {
  const navigate = useNavigate();
  const { keycloak } = useKeycloak();

  const cards = [
    { icon: FiMap,       label: 'Carte interactive',    desc: 'Visualiser les villages et itinéraires optimisés.',  to: '/map',       roles: ['admin','analyst'] },
    { icon: FiCpu,       label: "Lancer l'optimisation", desc: 'Configurer et déclencher le solveur OR-Tools.',      to: '/solve',     roles: ['admin'] },
    { icon: FiClock,     label: 'Historique',            desc: 'Consulter les trajets passés et leurs résultats.',   to: '/history',   roles: ['admin','analyst'] },
    { icon: FiBarChart2, label: 'Tableau de bord',       desc: 'KPIs, graphiques et statistiques de crise.',        to: '/dashboard', roles: ['admin','analyst'] },
  ];

  const accessible = cards.filter(({ roles }) =>
    roles.some((r) => keycloak?.hasRealmRole(r))
  );

  const isAdmin = keycloak?.hasRealmRole('admin');


  return (
    <AppLayout>
      <div style={{ maxWidth: 900 }}>
        <div className="mb-8">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ color: '#e63946', fontSize: 22 }}>🔴</span>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e6edf3' }}>
              Système de Réponse Humanitaire — Maroc
            </h1>
          </div>
          <p style={{ color: '#8b949e', fontSize: 14 }}>
            Plateforme de logistique humanitaire dynamique · Modèle MDVRPTW-HF · Couverture nationale
          </p>
        </div>

        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
          {accessible.map(({ icon: Icon, label, desc, to }) => (
            <button
              key={to}
              onClick={() => navigate(to)}
              style={{
                background: '#161b22', border: '1px solid #30363d', borderRadius: 10,
                padding: '20px 18px', textAlign: 'left', cursor: 'pointer', transition: 'border-color 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#e63946')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = '#30363d')}
            >
              <Icon size={24} style={{ color: '#e63946', marginBottom: 10 }} />
              <div style={{ fontWeight: 600, color: '#e6edf3', fontSize: 14, marginBottom: 4 }}>{label}</div>
              <div style={{ color: '#8b949e', fontSize: 12, lineHeight: 1.5 }}>{desc}</div>
            </button>
          ))}
        </div>

        {!isAdmin && (
          <div className="mt-8 p-4 rounded-lg" style={{ background: '#2a9d8f15', border: '1px solid #2a9d8f', color: '#2a9d8f', fontSize: 13 }}>
            Connecté en tant qu'<strong>analyste</strong>. L'optimisation est réservée aux administrateurs.
          </div>
        )}
      </div>
    </AppLayout>
  );
};
