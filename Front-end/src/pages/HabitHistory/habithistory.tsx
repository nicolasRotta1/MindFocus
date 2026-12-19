import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getHabitProgressHistory, getDashboardHistory, getHabitById } from '../../Services/HabitsService';
import type { ProgressHistoryItem } from '../../Services/HabitsService';
import { addDays, calendarDate, fullDate, monthTitle } from '../../calendar';
import './habithistory.css';
import Navigation from '../../components/Navigation/Navigation';

const maxHistoryDays = 3660;

export default function HabitHistory() {
  const { id } = useParams<{ id: string }>();
  return <History key={id ?? 'rotina'} id={id} />;
}

function History({ id }: { id?: string }) {
  const navigate = useNavigate();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [name, setName] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [created, setCreated] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ range: string; days: ProgressHistoryItem[] }>();

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      if (id) {
        const habit = await getHabitById(id);
        if (!active) return;
        setName(habit.nome);
        setCreated(habit.criadoEm.slice(0, 10));
        setStartDate(addDays(habit.dataConsulta, -30));
        setEndDate(habit.dataConsulta);
      } else {
        const { de, ate, days } = await getDashboardHistory();
        if (!active) return;
        setStartDate(de);
        setEndDate(ate);
        setResult({ range: de + '/' + ate, days });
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
  const canLoad = Boolean(from && endDate && from <= endDate && !tooLong);

  useEffect(() => {
    if (error || !canLoad || result?.range === range) return;
    let active = true;
    const request = id
      ? getHabitProgressHistory(id, from, endDate)
      : getDashboardHistory({ de: from, ate: endDate }).then(data => data.days);
    request.then(days => {
      if (!active) return;
      setResult({ range, days });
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
  const completedCount = history.filter(h => h.progresso === 100).length;
  const totalPossibleDays = history.length;
  const totalWithProgress = history.filter(h => h.progresso > 0 || (h.valor ?? 0) > 0).length;

  const loading = !error && (!initialized || canLoad && result?.range !== range);
  const validation = invalid ? 'A data inicial não pode ser posterior à data final.'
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
            <p>{id ? 'Progresso em relação à meta de cada dia.' : 'Percentual de hábitos concluídos em cada dia.'}</p>
          </div>
          {initialized && (
            <div className="history-filters">
              <label>De
                <input id="startDate" type="date" value={startDate}
                  onChange={e => { setError(''); setStartDate(e.target.value); }} />
              </label>
              <label>Até
                <input id="endDate" type="date" value={endDate}
                  onChange={e => { setError(''); setEndDate(e.target.value); }} />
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
              <div><strong className="history-stat-value">{completedCount}</strong>Dias completos</div>
              <div><strong>{totalWithProgress}</strong>Dias com progresso</div>
              <div><strong>{Math.round(completedCount / totalPossibleDays * 100)}%</strong>Taxa de conclusão</div>
            </div>
            {!totalWithProgress && <p className="no-progress">Nenhum progresso neste período.</p>}
            <div className="history-columns">
              <section className="surface">
                <h2>Calendário</h2>
                <div className="legend">
                  <span>0%</span><span data-level="partial">1–99%</span><span data-level="full">100%</span>
                </div>
                {Array.from(months, ([month, days]) => (
                  <section key={month}>
                    <h3 className="history-calendar-title">{monthTitle.format(calendarDate(month + '-01'))}</h3>
                    <div className="month">
                      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <small key={day}>{day}</small>)}
                      {days.map(({ data, progresso }, index) => (
                        <time key={data} className="history-day" dateTime={data}
                          data-level={progresso === 100 ? 'full' : progresso ? 'partial' : undefined}
                          style={{ gridColumnStart: index === 0 ? calendarDate(data).getUTCDay() + 1 : undefined }}
                          title={data + ': ' + progresso + '%'}>
                          {Number(data.slice(-2))}
                        </time>
                      ))}
                    </div>
                  </section>
                ))}
              </section>
              <section className="surface">
                <h2>Dia a dia</h2>
                {[...history].reverse().map(item => (
                  <div key={item.data} className="row history-date-item">
                    <time dateTime={item.data} className="history-date-label">{fullDate.format(calendarDate(item.data))}</time>
                    <strong className="history-date-progress">
                      {item.progresso}%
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
