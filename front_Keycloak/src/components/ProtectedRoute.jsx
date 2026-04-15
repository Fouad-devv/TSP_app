import { useNavigate } from 'react-router-dom';
import { useKeycloak } from '@react-keycloak/web';
import Spinner from './Spinner';

export const ProtectedRoute = ({ children }) => {
  const { keycloak, initialized } = useKeycloak();

  if (initialized && window.location.hash) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  if (!initialized) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: '#0d1117' }}>
        <Spinner label="Chargement…" padY={0} />
      </div>
    );
  }

  if (!keycloak?.authenticated) {
    keycloak.login({ redirectUri: window.location.href });
    return null;
  }

  return children;
};

/**
 * RoleProtectedRoute — renders children only if user holds one of the required roles.
 * Waits for Keycloak to fully initialize before checking roles.
 */
export const RoleProtectedRoute = ({ children, roles = [] }) => {
  const { keycloak, initialized } = useKeycloak();
  const navigate = useNavigate();

  // Wait for Keycloak to finish initializing before evaluating roles
  if (!initialized) {
    return (
      <div className="flex items-center justify-center h-screen" style={{ background: '#0d1117' }}>
        <Spinner label="Chargement…" padY={0} />
      </div>
    );
  }

  const hasRole = roles.some((r) => keycloak?.hasRealmRole(r));
  if (!hasRole) {
    setTimeout(() => navigate('/unauthorized', { replace: true }), 0);
    return null;
  }

  return children;
};