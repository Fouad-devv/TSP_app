import { useState, useCallback } from 'react';
import useAxiosPrivate from '../api/useAxiosPrivate';

const BASE = '/api/blocked-routes';

export default function useBlockedRoutes() {
  const api = useAxiosPrivate();
  const [routes,  setRoutes]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const fetchRoutes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(BASE);
      setRoutes(data);
    } catch (e) {
      setError(e.response?.data?.error || 'Erreur chargement.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  const addRoute = useCallback(async (payload) => {
    const { data } = await api.post(BASE, payload);
    setRoutes((prev) => [data, ...prev]);
    return data;
  }, [api]);

  const toggleActive = useCallback(async (id, active) => {
    const { data } = await api.patch(`${BASE}/${id}`, { active });
    setRoutes((prev) => prev.map((r) => r._id === id ? { ...r, active } : r));
    return data;
  }, [api]);

  const removeRoute = useCallback(async (id) => {
    await api.delete(`${BASE}/${id}`);
    setRoutes((prev) => prev.filter((r) => r._id !== id));
  }, [api]);

  return { routes, loading, error, fetchRoutes, addRoute, toggleActive, removeRoute };
}
