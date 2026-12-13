import api, { API_ENDPOINTS } from '../config/api';
import type { HabitRequest, HabitResponse, HabitStats, DashboardUsuario, HabitType, HabitFrequency, HabitStatus } from '../Types';

export interface ProgressHistoryItem {
  data: string;
  progresso: number;
  valor?: number;
}

export interface HabitFilters {
  tipo?: HabitType | '';
  status?: HabitStatus | '';
  frequencia?: HabitFrequency | '';
  nome?: string;
}

export const getHabits = async (filters?: HabitFilters): Promise<HabitResponse[]> => {
  const params = new URLSearchParams();
  
  if (filters?.tipo) params.append('tipo', filters.tipo);
  if (filters?.status) params.append('status', filters.status);
  if (filters?.frequencia) params.append('frequencia', filters.frequencia);
  if (filters?.nome) params.append('nome', filters.nome);
  
  const queryString = params.toString();
  const url = queryString ? `${API_ENDPOINTS.HABITO.BASE}?${queryString}` : API_ENDPOINTS.HABITO.BASE;
  
  const { data } = await api.get(url);
  return data;
};

export const createHabit = async (payload: HabitRequest): Promise<HabitResponse> => {
  const { data } = await api.post(API_ENDPOINTS.HABITO.BASE, payload);
  return data;
};

export const updateHabit = async (id: number | string, payload: Partial<HabitRequest>): Promise<HabitResponse> => {
  const { data } = await api.put(`${API_ENDPOINTS.HABITO.BASE}/${id}`, payload);
  return data;
};

export const deleteHabit = async (id: number | string): Promise<void> => {
  await api.delete(`${API_ENDPOINTS.HABITO.BASE}/${id}`);
};

interface Completion {
  mensagem: string;
  conclusaoId: string;
  data: string;
  valor?: number;
  streakAtual: number;
}

interface UndoCompletion {
  mensagem: string;
  habitoId: string;
  streakAtual: number;
}

export const concludeHabit = async (id: number | string, valor?: number): Promise<Completion> => {
  const { data } = await api.post<Completion>(API_ENDPOINTS.HABITO.CONCLUDE(id), null, { params: { valor } });
  if (valor != null) {
    try {
      await updateProgress(id, valor);
    } catch {
      console.warn('Não foi possível atualizar o progresso.');
    }
  }
  return data;
};

export const unconcludeHabit = async (id: number | string): Promise<UndoCompletion> => {
  const { data } = await api.post<UndoCompletion>(API_ENDPOINTS.HABITO.UNCONCLUDE(id));
  return data;
};

export const updateProgress = async (id: number | string, valor: number): Promise<void> => {
  const url = `${API_ENDPOINTS.HABITO.PROGRESS(id)}?valor=${encodeURIComponent(String(valor))}`;
  await api.post(url);
};

export const getHabitStats = async (id: number | string): Promise<HabitStats> => {
  const { data } = await api.get<HabitStats>(API_ENDPOINTS.HABITO.STATS(id));
  return data;
};

export const getHabitById = async (id: number | string): Promise<HabitResponse> => {
  const { data } = await api.get(`${API_ENDPOINTS.HABITO.BASE}/${id}`);
  return data;
};

export const isHabitCompletedToday = async (id: number | string): Promise<boolean> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.COMPLETED_TODAY(id));
  return data?.concluidoHoje ?? false;
};

export const getHabitHistory = async (id: number | string, de: string, ate: string): Promise<string[]> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.HISTORY(id, de, ate));
  return data?.datasConcluidas ?? [];
};

export const getDashboardUsuario = async (): Promise<DashboardUsuario> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.DASHBOARD_USER);
  return data;
};

export const getDashboardOverview = async (): Promise<DashboardUsuario> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.OVERVIEW);
  return data;
};

export const getHabitProgressHistory = async (id: number | string, de: string, ate: string): Promise<ProgressHistoryItem[]> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.HISTORY_PROGRESS(id, de, ate));
  return data?.historico ?? [];
};

export const getDashboardHistory = async (de: string, ate: string): Promise<ProgressHistoryItem[]> => {
  const url = `/api/habitos/dashboard/historico?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`;
  const { data } = await api.get<{ historico: { data: string; percentual: number }[] }>(url);
  // data.historico is array of { data, concluidos, totalHabitos, percentual }
  return (data?.historico ?? []).map(d => ({ data: d.data, progresso: d.percentual, valor: undefined }));
};
