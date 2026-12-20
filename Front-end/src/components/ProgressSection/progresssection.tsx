import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { calendarDate, fullDate } from '../../calendar';
import type { DashboardUsuario } from '../../Services/habits';
import type { ProgressHistoryItem } from '../../Services/HabitsService';
import './progresssection.css';

interface Props {
  summary: DashboardUsuario;
  days?: ProgressHistoryItem[];
  retry: () => void;
}

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

export default function ProgressSection({ summary, days, retry }: Props) {
  return (
    <aside className="surface week">
      <h2>Últimos 7 dias</h2>
      <p>Metas atingidas por dia. Hoje inclui a semana e o mês em andamento.</p>
      {days ? (
        <div className="bars">
          {days.map(({ data, progresso, previsto }) => {
            const date = calendarDate(data);
            const label = fullDate.format(date) + ', ' + (previsto ? progresso + '%' : 'sem metas');
            return (
              <div key={data} title={label} aria-label={label} role="img">
                <b>{previsto ? progresso + '%' : '—'}</b>
                <div className="column"><div style={{ height: progresso + '%' }} /></div>
                {weekday.format(date).replace('.', '')}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <p role="alert">Não foi possível carregar o gráfico.</p>
          <button onClick={retry}>Tentar novamente</button>
        </>
      )}
      <div className="row">Maior sequência atual <strong>{summary.streakAtual} {summary.streakAtual === 1 ? 'período' : 'períodos'}</strong></div>
      <div className="row">Metas atingidas na semana <strong>{summary.concluidosSemana}</strong></div>
      <Link to="/rotina">Ver rotina <ArrowRight /></Link>
    </aside>
  );
}
