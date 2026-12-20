export type HabitType = 'SIM_NAO' | 'QUANTITATIVO';
export type HabitFrequency = 'DIARIO' | 'SEMANAL' | 'MENSAL';
export type HabitStatus = 'PENDENTE' | 'CONCLUIDO';

export const frequencies: Record<HabitFrequency, string> = {
  DIARIO: 'Diário',
  SEMANAL: 'Semanal',
  MENSAL: 'Mensal',
};

export const periodLabel: Record<HabitFrequency, string> = {
  DIARIO: 'de hoje',
  SEMANAL: 'da semana',
  MENSAL: 'do mês',
};

export const streakLabel = (count: number, frequency: HabitFrequency) => {
  const singular = count === 1;
  const labels = {
    DIARIO: singular ? 'dia seguido' : 'dias seguidos',
    SEMANAL: singular ? 'semana seguida' : 'semanas seguidas',
    MENSAL: singular ? 'mês seguido' : 'meses seguidos',
  };
  return count + ' ' + labels[frequency];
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
  inicioPeriodo: string;
  fimPeriodo: string;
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
  msAteProximoDia: number;
  streakAtual: number;
  dataConsulta: string;
}
