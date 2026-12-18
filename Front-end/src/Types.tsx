export type HabitType = 'SIM_NAO' | 'QUANTITATIVO';
export type HabitFrequency = 'DIARIO' | 'SEMANAL' | 'MENSAL';
export type HabitStatus = 'PENDENTE' | 'CONCLUIDO' | 'ATRASADO';

export interface HabitRequest {
  nome: string;
  tipo: HabitType;
  frequencia: HabitFrequency;
  metaValor?: number;
  unidade?: string;
}

export interface HabitResponse {
  id: string;           
  nome: string;
  concluido: boolean;
  progresso: number;
  valorHoje?: number;
  streakAtual: number;
  status: HabitStatus;
  tipo: HabitType;
  frequencia: HabitFrequency;
  metaValor?: number;
  unidade?: string;
  dataConsulta: string;
  criadoEm: string;
  atualizadoEm: string; 
  notificacaoAtiva?: boolean; 
}

export interface DashboardUsuario {
  usuarioId: string;
  totalHabitos: number;
  concluidosHoje: number;
  concluidosSemana: number;
  percentualHoje: number;
  streakAtual: number;
  dataConsulta: string;
  completedDays?: boolean[];
  weeklyStats?: number[];
  monthProgress?: number;
}
