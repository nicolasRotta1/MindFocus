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
      <p>Percentual de hábitos concluídos</p>
      {days ? (
        <div className="bars">
          {days.map(({ data, progresso }) => {
            const date = calendarDate(data);
            return (
              <div key={data} title={fullDate.format(date)} aria-label={fullDate.format(date) + ', ' + progresso + '%'} role="img">
                <b>{progresso}%</b>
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
      <div className="row">Maior sequência atual <strong>{summary.streakAtual} {summary.streakAtual === 1 ? 'dia' : 'dias'}</strong></div>
      <div className="row">Conclusões desde segunda <strong>{summary.concluidosSemana}</strong></div>
      <Link to="/rotina">Ver rotina <ArrowRight /></Link>
    </aside>
  );
}
