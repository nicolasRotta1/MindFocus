import api, { API_ENDPOINTS } from '../config/api';
import type { HabitRequest, HabitResponse, DashboardUsuario, HabitType, HabitFrequency } from './habits';

export interface ProgressHistoryItem {
  data: string;
  progresso: number;
  previsto: boolean;
  frequencia?: HabitFrequency;
  totalHabitos?: number;
  concluidos?: number;
  comProgresso?: number;
  valor?: number;
  tipo?: HabitType;
  metaValor?: number;
  unidade?: string;
}

export const getHabits = async (): Promise<HabitResponse[]> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.BASE);
  return data;
};

export const createHabit = async (payload: HabitRequest): Promise<HabitResponse> => {
  const { data } = await api.post(API_ENDPOINTS.HABITO.BASE, payload);
  return data;
};

const headers = (habit: HabitResponse) => ({ 'If-Match': habit.revisao });

export const updateHabit = async (habit: HabitResponse, payload: HabitRequest, discardToday: boolean): Promise<HabitResponse> => {
  const { data } = await api.put(`${API_ENDPOINTS.HABITO.BASE}/${habit.id}`, payload, {
    headers: headers(habit),
    params: discardToday ? { descartarRegistroHoje: true } : undefined,
  });
  return data;
};

export const deleteHabit = async (habit: HabitResponse): Promise<void> => {
  await api.delete(`${API_ENDPOINTS.HABITO.BASE}/${habit.id}`, { headers: headers(habit) });
};

interface Completion {
  mensagem: string;
  conclusaoId: string;
  progresso: number;
  concluido: boolean;
  data: string;
  valor?: number;
  streakAtual: number;
}

interface UndoCompletion {
  mensagem: string;
  habitoId: string;
  streakAtual: number;
}

export const concludeHabit = async (habit: HabitResponse, valor?: number): Promise<Completion> => {
  const { data } = await api.post<Completion>(API_ENDPOINTS.HABITO.CONCLUDE(habit.id), null, {
    headers: headers(habit), params: { valor },
  });
  return data;
};

export const unconcludeHabit = async (habit: HabitResponse): Promise<UndoCompletion> => {
  const { data } = await api.post<UndoCompletion>(API_ENDPOINTS.HABITO.UNCONCLUDE(habit.id), null, { headers: headers(habit) });
  return data;
};

export const getHabitById = async (id: number | string): Promise<HabitResponse> => {
  const { data } = await api.get(`${API_ENDPOINTS.HABITO.BASE}/${id}`);
  return data;
};

export const getDashboardUsuario = async (): Promise<DashboardUsuario> => {
  const { data } = await api.get(API_ENDPOINTS.HABITO.DASHBOARD_USER);
  return data;
};

interface HistoryResponse<T> {
  dataConsulta: string;
  msAteProximoDia: number;
  periodo: { de: string; ate: string };
  historico: T[];
}

interface RoutineDay {
  data: string;
  percentual: number;
  totalHabitos: number;
  concluidos: number;
  comProgresso: number;
}

function historyDates(data: HistoryResponse<unknown>) {
  return { ...data.periodo, today: data.dataConsulta, nextDay: Date.now() + data.msAteProximoDia };
}

export const getHabitProgressHistory = async (id: number | string, de: string, ate: string) => {
  const { data } = await api.get<HistoryResponse<ProgressHistoryItem>>(API_ENDPOINTS.HABITO.HISTORY_PROGRESS(id, de, ate));
  return { ...historyDates(data), days: data.historico };
};

export const getDashboardHistory = async (params?: { de: string; ate: string }) => {
  const { data } = await api.get<HistoryResponse<RoutineDay>>('/api/habitos/dashboard/historico', { params });
  return {
    ...historyDates(data),
    days: data.historico.map((d): ProgressHistoryItem => ({
      data: d.data, progresso: d.percentual, previsto: d.totalHabitos > 0,
      totalHabitos: d.totalHabitos, concluidos: d.concluidos, comProgresso: d.comProgresso,
    })),
  };
};
