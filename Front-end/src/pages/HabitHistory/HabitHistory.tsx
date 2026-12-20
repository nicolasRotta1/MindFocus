import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getHabitProgressHistory, getDashboardHistory, getHabitById } from '../../services/habitsService';
import { frequencies } from '../../services/habits';
import type { ProgressHistoryItem } from '../../services/habitsService';
import { addDays, calendarDate, fullDate, monthTitle } from '../../calendar';
import { useDayRollover } from '../../useDayRollover';
import './habit-history.css';
import Navigation from '../../components/Navigation/Navigation';

const maxHistoryDays = 3660;

export default function HabitHistory() {
  const { id } = useParams<{ id: string }>();
  return <History key={id ?? 'rotina'} id={id} />;
}

function History({ id }: { id?: string }) {
  const navigate = useNavigate();
  const [start, setStart] = useState<string>();
  const [end, setEnd] = useState<string>();
  const [nextDay, setNextDay] = useState<number>();
  const [initialized, setInitialized] = useState(false);
  const [name, setName] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [today, setToday] = useState('');
  const [created, setCreated] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ range: string; days: ProgressHistoryItem[] }>();

  // A janela inicial acompanha hoje. Um intervalo escolhido manualmente fica fixo.
  const startDate = start ?? (today ? addDays(today, -30) : '');
  const endDate = end ?? today;

  useDayRollover(nextDay, () => {
    setNextDay(undefined);
    setInitialized(false);
    setResult(undefined);
    setError('');
    setAttempt(n => n + 1);
  });

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      if (id) {
        const habit = await getHabitById(id);
        if (!active) return;
        setName(habit.nome);
        setCreated(habit.criadoEm.slice(0, 10));
        setToday(habit.dataConsulta);
      } else {
        const history = await getDashboardHistory();
        if (!active) return;
        setToday(history.today);
        setNextDay(history.nextDay);
        setResult({ range: history.de + '/' + history.ate, days: history.days });
      }
      setInitialized(true);
    };
    loadInitial().catch(() => {
      if (active) setError('Erro ao abrir o histórico.');
    });
    return () => { active = false; };
  }, [id, attempt]);

  const invalid = Boolean(startDate && endDate && startDate > endDate);
  const from = startDate && startDate < created ? created : startDate;
  const range = from + '/' + endDate;
  const tooLong = Boolean(from && endDate &&
    (calendarDate(endDate).getTime() - calendarDate(from).getTime()) / 86_400_000 >= maxHistoryDays);
  const future = Boolean(today && endDate > today);
  const canLoad = Boolean(initialized && from && endDate && from <= endDate && !tooLong && !future);

  useEffect(() => {
    if (error || !canLoad || result?.range === range) return;
    let active = true;
    const request = id
      ? getHabitProgressHistory(id, from, endDate)
      : getDashboardHistory({ de: from, ate: endDate });
    request.then(history => {
      if (!active) return;
      setToday(history.today);
      setNextDay(history.nextDay);
      setResult({ range, days: history.days });
      setError('');
    }).catch(() => {
      if (!active) return;
      setResult(undefined);
      setError('Erro ao carregar histórico.');
    });
    return () => { active = false; };
  }, [id, from, endDate, range, canLoad, result?.range, error]);

  const history = canLoad && result?.range === range ? result.days : [];

  const months = new Map<string, ProgressHistoryItem[]>();
  for (const day of history) {
    const month = day.data.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month)?.push(day);
  }
  const scheduled = history.filter(h => h.previsto);
  const completedCount = scheduled.filter(h => h.progresso === 100).length;
  const totalWithProgress = scheduled.filter(h => h.progresso > 0 || (h.valor ?? 0) > 0 || (h.comProgresso ?? 0) > 0).length;
  const rate = scheduled.length ? Math.floor(completedCount * 100 / scheduled.length) + '%' : '—';

  const loading = !error && (!initialized || canLoad && result?.range !== range);
  const validation = invalid ? 'A data inicial não pode ser posterior à data final.'
    : future ? 'A data final não pode ser posterior a hoje.'
    : tooLong ? 'Selecione até 3.660 dias por consulta.'
    : endDate && endDate < created ? 'O hábito ainda não existia nesse período.'
    : !startDate || !endDate ? 'Preencha as duas datas.' : '';

  return (
    <>
      <Navigation />
      <main className="wrap history">
        <button onClick={() => navigate('/dashboard')}><ArrowLeft />Voltar</button>
        <div className="row history-head">
          <div>
            {id && <p className="kicker">Histórico do hábito</p>}
            <h1>{id ? name : 'Minha rotina'}</h1>
            <p>{id ? 'Progresso por período.' : 'Percentual de metas atingidas em cada data.'}</p>
            <p>As metas aparecem no fechamento de cada período. O período atual aparece hoje.</p>
          </div>
          {initialized && (
            <div className="history-filters">
              <label>De
                <input id="startDate" type="date" max={today} value={startDate}
                  onChange={e => { setError(''); setStart(e.target.value); setEnd(endDate); }} />
              </label>
              <label>Até
                <input id="endDate" type="date" max={today} value={endDate}
                  onChange={e => { setError(''); setStart(startDate); setEnd(e.target.value); }} />
              </label>
            </div>
          )}
        </div>
        {loading ? <p role="status">Carregando histórico…</p> : error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={() => {
              setError('');
              if (!initialized) setAttempt(n => n + 1);
            }}>Tentar novamente</button>
          </>
        ) : validation ? <p role="alert">{validation}</p> : !history.length ? (
          <p>Nenhum registro neste período.</p>
        ) : (
          <>
            <div className="history-stats">
              <div><strong className="history-stat-value">{completedCount}</strong>{id ? 'Metas atingidas' : 'Dias completos'}</div>
              <div><strong>{totalWithProgress}</strong>{id ? 'Períodos com progresso' : 'Dias com progresso'}</div>
              <div><strong>{rate}</strong>Taxa de conclusão</div>
            </div>
            <p className="no-progress">
              {!scheduled.length ? 'Nenhuma meta prevista neste intervalo.' :
                id ? `A taxa considera apenas os períodos com meta (${scheduled.length}).` :
                  `A taxa considera apenas os dias com metas (${scheduled.length}).`}
            </p>
            <div className="history-columns">
              <section className="surface">
                <h2>Calendário</h2>
                <div className="legend">
                  <span data-level="none">Sem meta</span><span>0%</span><span data-level="partial">1–99%</span><span data-level="full">100%</span>
                </div>
                {Array.from(months, ([month, days]) => (
                  <section key={month}>
                    <h3 className="history-calendar-title">{monthTitle.format(calendarDate(month + '-01'))}</h3>
                    <div className="month">
                      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <small key={day}>{day}</small>)}
                      {days.map(({ data, progresso, previsto }, index) => (
                        <time key={data} className="history-day" dateTime={data}
                          data-level={!previsto ? 'none' : progresso === 100 ? 'full' : progresso ? 'partial' : undefined}
                          style={{ gridColumnStart: index === 0 ? calendarDate(data).getUTCDay() + 1 : undefined }}
                          title={data + ': ' + (previsto ? progresso + '%' : 'sem meta')}>
                          {Number(data.slice(-2))}
                        </time>
                      ))}
                    </div>
                  </section>
                ))}
              </section>
              <section className="surface">
                <h2>Dia a dia</h2>
                {!scheduled.length && <p>Os dias sem meta ficam fora da taxa de conclusão.</p>}
                {[...scheduled].reverse().map(item => (
                  <div key={item.data} className="row history-date-item">
                    <time dateTime={item.data} className="history-date-label">{fullDate.format(calendarDate(item.data))}</time>
                    <strong className="history-date-progress">
                      {item.frequencia && item.frequencia !== 'DIARIO' && frequencies[item.frequencia] + ' · '}
                      {item.progresso}%
                      {item.totalHabitos != null && ' (' + item.concluidos + '/' + item.totalHabitos + ')'}
                      {item.comProgresso != null && item.comProgresso > (item.concluidos ?? 0) && ' · Progresso parcial'}
                      {item.tipo === 'QUANTITATIVO' && ' (' + (item.valor ?? 0) + '/' + item.metaValor + (item.unidade ? ' ' + item.unidade : '') + ')'}
                    </strong>
                  </div>
                ))}
              </section>
            </div>
          </>
        )}
      </main>
    </>
  );
}
