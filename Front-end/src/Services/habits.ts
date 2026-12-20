export type HabitType = 'SIM_NAO' | 'QUANTITATIVO';
export type HabitFrequency = 'DIARIO' | 'SEMANAL' | 'MENSAL';
export type HabitStatus = 'PENDENTE' | 'CONCLUIDO';

export const frequencies: Record<HabitFrequency, string> = {
  DIARIO: 'Diário',
  SEMANAL: 'Semanal',
  MENSAL: 'Mensal',
};

export interface HabitRequest {
  nome: string;
  tipo: HabitType;
  frequencia: HabitFrequency;
  metaValor?: number;
  unidade?: string;
}

export interface HabitResponse extends HabitRequest {
  id: string;
  concluido: boolean;
  progresso: number;
  valorHoje?: number;
  registradoHoje: boolean;
  revisao: string;
  streakAtual: number;
  status: HabitStatus;
  dataConsulta: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface DashboardUsuario {
  usuarioId: string;
  totalHabitos: number;
  concluidosHoje: number;
  concluidosSemana: number;
  percentualHoje: number;
  streakAtual: number;
  dataConsulta: string;
}
