import { useState, useCallback } from 'react';
import useAxiosPrivate from '../api/useAxiosPrivate';

const BASE = '/api/admin/users';

export default function useUsersAdmin() {
  const api = useAxiosPrivate();

  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const fetchUsers = useCallback(async (search = '') => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(BASE, { params: { search, max: 200 } });
      setUsers(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur lors du chargement.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  const createUser = useCallback(async (payload) => {
    const { data } = await api.post(BASE, payload);
    return data;
  }, [api]);

  const updateUser = useCallback(async (id, payload) => {
    const { data } = await api.put(`${BASE}/${id}`, payload);
    return data;
  }, [api]);

  const deleteUser = useCallback(async (id) => {
    const { data } = await api.delete(`${BASE}/${id}`);
    return data;
  }, [api]);

  const toggleStatus = useCallback(async (id, enabled) => {
    const { data } = await api.patch(`${BASE}/${id}/status`, { enabled });
    return data;
  }, [api]);

  const resetPassword = useCallback(async (id, password) => {
    const { data } = await api.post(`${BASE}/${id}/reset-password`, { password });
    return data;
  }, [api]);

  return {
    users, loading, error,
    fetchUsers, createUser, updateUser, deleteUser, toggleStatus, resetPassword,
  };
}
