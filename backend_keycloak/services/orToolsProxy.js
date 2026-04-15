import axios from 'axios';

const SOLVER_URL = process.env.PYTHON_SOLVER_URL || 'http://localhost:8000';

// OSRM overhead budget: 1 table call (30 s) + 1 route call per vehicle (30 s each).
// We allow up to 10 vehicles × 30 s + 60 s margin = 360 s of OSRM overhead.
const OSRM_OVERHEAD_MS = 360_000;

const solverClient = axios.create({
  baseURL: SOLVER_URL,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Send a solve request to the Python OR-Tools microservice.
 * Does NOT retry on timeout — a slow OSRM call is not a transient error and
 * retrying would double the user wait without any benefit.
 *
 * @param {object} payload - matches SolveRequest Pydantic schema
 * @returns {Promise<object>} SolveResponse JSON
 */
export async function callSolver(payload) {
  // Dynamic timeout: solver time limit + OSRM overhead
  const solverMs  = (payload.time_limit_seconds ?? 30) * 1_000;
  const timeoutMs = solverMs + OSRM_OVERHEAD_MS;

  let lastError;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const { data } = await solverClient.post('/solve', payload, { timeout: timeoutMs });
      return data;
    } catch (err) {
      lastError = err;
      const isTimeout = err.code === 'ECONNABORTED';
      const isNetwork = !err.response;
      // Don't retry on timeout — it just doubles the user wait for no benefit
      if (isTimeout || !isNetwork || attempt === 2) break;
      console.warn('[orToolsProxy] Attempt %d failed, retrying …', attempt);
    }
  }

  // Return structured error instead of crashing
  const detail =
    lastError?.response?.data?.detail ||
    lastError?.message ||
    'Service solveur indisponible.';

  return {
    status: 'error',
    routes: [],
    total_distance_km: 0,
    objective_score: 0,
    solver_status: 'ERROR',
    error: detail,
    computation_time_ms: 0,
  };
}

/** Health check for the Python solver */
export async function checkSolverHealth() {
  try {
    const { data } = await solverClient.get('/health', { timeout: 5000 });
    return data?.status === 'ok';
  } catch {
    return false;
  }
}
