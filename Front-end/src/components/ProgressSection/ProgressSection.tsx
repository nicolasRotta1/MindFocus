import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { addDays, calendarDate, fullDate } from '../../calendar';
import type { DashboardUsuario } from '../../services/habits';
import { getDashboardHistory, type ProgressHistoryItem } from '../../services/habitsService';
import './progress-section.css';

interface Props {
  summary: DashboardUsuario;
}

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' });

export default function ProgressSection({ summary }: Props) {
  const [days, setDays] = useState<ProgressHistoryItem[] | null>();
  const [attempt, setAttempt] = useState(0);
  const ate = summary.dataConsulta;

  useEffect(() => {
    let active = true;
    getDashboardHistory({ de: addDays(ate, -6), ate }).then(history => {
      if (active) setDays(history.days);
    }).catch(() => {
      if (active) setDays(null);
    });
    return () => { active = false; };
  }, [ate, attempt]);

  return (
    <aside className="surface week">
      <h2>Últimos 7 dias</h2>
      <p>Metas atingidas por dia. Hoje inclui a semana e o mês em andamento.</p>
      {days === undefined ? <p role="status">Carregando gráfico…</p> : days ? (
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
          <button onClick={() => { setDays(undefined); setAttempt(n => n + 1); }}>Tentar novamente</button>
        </>
      )}
      <div className="row">Maior sequência atual <strong>{summary.streakAtual} {summary.streakAtual === 1 ? 'período' : 'períodos'}</strong></div>
      <div className="row">Metas atingidas na semana <strong>{summary.concluidosSemana}</strong></div>
      <Link to="/rotina">Ver rotina <ArrowRight /></Link>
    </aside>
  );
}
