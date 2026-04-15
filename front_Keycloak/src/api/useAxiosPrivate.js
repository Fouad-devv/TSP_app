import { useEffect } from 'react';
import axios from 'axios';
import { useKeycloak } from '@react-keycloak/web';
import { useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const axiosPrivate = axios.create({ baseURL: API_BASE });

const useAxiosPrivate = () => {
  const { keycloak } = useKeycloak();
  const navigate = useNavigate();

  useEffect(() => {
    const reqIntercept = axiosPrivate.interceptors.request.use(async (config) => {
      if (!keycloak?.authenticated) return config;
      try {
        await keycloak.updateToken(30);
        config.headers.Authorization = `Bearer ${keycloak.token}`;
      } catch {
        keycloak.login({ redirectUri: window.location.href });
      }
      return config;
    });

    const resIntercept = axiosPrivate.interceptors.response.use(
      (res) => res,
      (err) => {
        if (err.response?.status === 401) {
          keycloak.login({ redirectUri: window.location.href });
        } else if (err.response?.status === 403) {
          navigate('/unauthorized', { replace: true });
        }
        return Promise.reject(err);
      }
    );

    return () => {
      axiosPrivate.interceptors.request.eject(reqIntercept);
      axiosPrivate.interceptors.response.eject(resIntercept);
    };
  }, [keycloak, navigate]);

  return axiosPrivate;
};

export default useAxiosPrivate;
