import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../api/useAxiosPrivate';

export function useVilles(params = {}) {
  const axios = useAxiosPrivate();
  return useQuery({
    queryKey: ['villes', params],
    queryFn: async () => {
      const { data } = await axios.get('/api/villes', { params });
      return data;
    },
    staleTime: 60_000,
  });
}

export function useHistory(params = {}) {
  const axios = useAxiosPrivate();
  return useQuery({
    queryKey: ['history', params],
    queryFn: async () => {
      const { data } = await axios.get('/api/history', { params });
      return data;
    },
    staleTime: 30_000,
  });
}

export function useTrajetById(id) {
  const axios = useAxiosPrivate();
  return useQuery({
    queryKey: ['trajet', id],
    queryFn: async () => {
      const { data } = await axios.get(`/api/history/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

export function useStats() {
  const axios = useAxiosPrivate();
  return useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const { data } = await axios.get('/api/users/stats');
      return data;
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export function useSolveMutation() {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload) => {
      const { data } = await axios.post('/api/solve', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['history'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
