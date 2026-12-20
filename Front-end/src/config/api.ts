import axios from 'axios';
import { clearToken, getToken } from '../Services/session';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
export const API_NOTIFICATION_BASE_URL = import.meta.env.VITE_NOTIFICATION_BASE_URL || 'http://localhost:8090';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `/api/auth/login`,
    REGISTER: `/api/auth/register`,
    LOGOUT: `/api/auth/logout`,
  },
  USUARIO: {
    ATUAL: `/api/usuarios/atual`,
  },
  HABITO: {
    BASE: `/api/habitos`,
    CONCLUDE: (id: number | string) => `/api/habitos/${id}/concluir`,
    UNCONCLUDE: (id: number | string) => `/api/habitos/${id}/desconcluir`,
    HISTORY_PROGRESS: (id: number | string, de: string, ate: string) =>
      `/api/habitos/${id}/historico-progresso?de=${de}&ate=${ate}`,
    DASHBOARD_USER: `/api/habitos/dashboard/usuario`,
  },
  NOTIFICATIONS: {
    LIST: `/api/notifications`,
    UNREAD_COUNT: `/api/notifications/unread/count`,
    MARK_READ: (id: string) => `/api/notifications/${id}/read`,
  },
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(config => {
  const token = getToken();
  const isPublic = config.url === API_ENDPOINTS.AUTH.LOGIN || config.url === API_ENDPOINTS.AUTH.REGISTER;
  if (token && !isPublic) config.headers.set('Authorization', 'Bearer ' + token);
  return config;
});

api.interceptors.response.use(response => response, (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    const config = error.config;
    const token = getToken();
    // Uma resposta de notificações ou de uma sessão anterior não encerra a sessão atual.
    if (token && config?.url?.startsWith('/api/') &&
        !config.url.startsWith(API_ENDPOINTS.NOTIFICATIONS.LIST) &&
        config.headers.get('Authorization') === 'Bearer ' + token) {
      clearToken(token);
    }
  }
  return Promise.reject(error);
});

interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  errors: Record<string, string>;
}

export function errorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError<ApiError>(error)) return fallback;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return error.config?.method === 'get'
      ? 'O servidor demorou para responder. Tente novamente.'
      : 'O servidor demorou para responder. Confira se a alteração foi salva antes de repetir.';
  }
  if (!error.response) return 'Falha de conexão. Tente novamente.';
  const { data, status } = error.response;
  if (status >= 500) return 'Serviço temporariamente indisponível. Tente novamente.';
  return Object.values(data?.errors ?? {})[0] || data?.message || fallback;
}

export default api;
