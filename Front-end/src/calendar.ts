// As datas da API já representam dias de calendário. Usar UTC em todas as
// operações evita aplicar o fuso do navegador ou transições de horário de verão.
export function calendarDate(day: string): Date {
  return new Date(day + 'T00:00:00Z');
}

export function addDays(day: string, count: number): string {
  const date = calendarDate(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function formatCreationDate(timestamp: string): string {
  return timestamp.slice(0, 10).split('-').reverse().join('/');
}

export const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' });
export const monthTitle = new Intl.DateTimeFormat('pt-BR', {
  month: 'long', year: 'numeric', timeZone: 'UTC',
});
