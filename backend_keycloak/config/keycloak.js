// config/keycloak.js
import Keycloak from 'keycloak-connect';

/**
 * Factory — called from app.js after dotenv.config() so env vars are available.
 * Accepts the session store so the caller controls persistence.
 */
export function createKeycloak(store) {
  const config = {
    'realm':                 process.env.KEYCLOAK_REALM      || 'TSP_PROJECT',
    'auth-server-url':       process.env.KEYCLOAK_SERVER_URL || 'http://localhost:8081/',
    'resource':              process.env.KEYCLOAK_CLIENT_ID  || 'TSP_Client',
    'bearer-only':           true,
    'ssl-required':          'external',
    'verify-token-audience': false, // Set to true only after adding an audience mapper in Keycloak for this client
  };

  return new Keycloak({ store }, config);
}
