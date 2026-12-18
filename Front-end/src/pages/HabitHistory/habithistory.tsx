import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar } from 'lucide-react';
import { getHabitProgressHistory, getDashboardHistory, getHabitById } from '../../Services/HabitsService';
import type { ProgressHistoryItem } from '../../Services/HabitsService';
import { addDays, calendarDate, fullDate, monthTitle } from '../../calendar';
import './habithistory.css';
import Sidebar from '../../components/SideBar/sidebar';

const maxHistoryDays = 3660;

export default function HabitHistory() {
  const { id } = useParams<{ id: string }>();
  return <History key={id ?? 'rotina'} id={id} />;
}

function History({ id }: { id?: string }) {
  const navigate = useNavigate();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [created, setCreated] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ range: string; days: ProgressHistoryItem[] }>();

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      if (id) {
        const habit = await getHabitById(id);
        if (!active) return;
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
    };
    loadInitial().catch(() => {
      if (active) setError('Erro ao abrir o histórico.');
    });
    return () => { active = false; };
  }, [id]);

  const invalid = Boolean(startDate && endDate && startDate > endDate);
  const from = startDate && startDate < created ? created : startDate;
  const range = from + '/' + endDate;
  const tooLong = Boolean(from && endDate &&
    (calendarDate(endDate).getTime() - calendarDate(from).getTime()) / 86_400_000 >= maxHistoryDays);
  const canLoad = Boolean(from && endDate && from <= endDate && !tooLong);

  useEffect(() => {
    if (!canLoad || result?.range === range) return;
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
      setResult({ range, days: [] });
      setError('Erro ao carregar histórico.');
    });
    return () => { active = false; };
  }, [id, from, endDate, range, canLoad, result?.range]);

  const history = canLoad && result?.range === range ? result.days : [];

  /**
   * Retorna a cor de fundo conforme o progresso:
   * 100% = verde (#10b981)
   * 50-99% = amarelo (#f59e0b)
   * 25-49% = laranja (#ff9500)
   * < 25% = vermelho (#ef4444)
   */
  const getProgressColor = (progresso: number): string => {
    if (progresso === 100) return '#10b981';
    if (progresso >= 50) return '#f59e0b';
    if (progresso >= 25) return '#ff9500';
    return '#ef4444';
  };

  const months = new Map<string, ProgressHistoryItem[]>();
  for (const day of history) {
    const month = day.data.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month)?.push(day);
  }
  const completedCount = history.filter(h => h.progresso === 100).length;
  const totalPossibleDays = history.length;
  const totalWithProgress = history.filter(h => h.progresso > 0 || (h.valor ?? 0) > 0).length;

  if (!result && !error && (!startDate || canLoad)) {
    return (
      <div className="mf-app-root">
        <Sidebar />
        <div className="mf-main-content">
          <main className="mf-main-padded">
            <div className="history-loading">
              <p>Carregando histórico...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="mf-app-root">
      <Sidebar />
      <div className="mf-main-content">
        <main className="mf-main-padded">
          <div className="history-header">
            <button className="history-back" onClick={() => navigate('/dashboard')}>
              <ArrowLeft size={20} />
              <span>Voltar</span>
            </button>
            <h1>Histórico de Conclusões</h1>
          </div>

          {invalid ? <div className="history-error" role="alert">A data inicial não pode ser posterior à data final.</div>
            : tooLong ? <div className="history-error" role="alert">Selecione até 3.660 dias por consulta.</div>
            : error && <div className="history-error" role="alert">{error}</div>}

          <div className="history-container">
            {/* Estatísticas */}
            <div className="history-stats">
              <div className="history-stat">
                <span className="history-stat-label">100% Concluído</span>
                <span className="history-stat-value">{completedCount}</span>
              </div>
              <div className="history-stat">
                <span className="history-stat-label">Com Progresso</span>
                <span className="history-stat-value">{totalWithProgress}</span>
              </div>
              <div className="history-stat">
                <span className="history-stat-label">Taxa Completa</span>
                <span className="history-stat-value">
                  {totalPossibleDays > 0 ? Math.round((completedCount / totalPossibleDays) * 100) : 0}%
                </span>
              </div>
            </div>

            {/* Filtros de Data */}
            <div className="history-filters">
              <div className="history-filter-group">
                <label htmlFor="startDate">De</label>
                <input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="history-date-input"
                />
              </div>
              <div className="history-filter-group">
                <label htmlFor="endDate">Até</label>
                <input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="history-date-input"
                />
              </div>
            </div>

            {/* Calendário */}
            <div className="history-calendar">
              {Array.from(months, ([month, days]) => (
                  <section key={month}>
                    <h3 className="history-calendar-title">{monthTitle.format(calendarDate(month + '-01'))}</h3>
                    <div className="history-weekdays">
                      {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(name =>
                        <div className="history-weekday" key={name}>{name}</div>
                      )}
                    </div>
                    <div className="history-days">
                      {days.map(({ data, progresso }, index) => (
                        <div key={data} className={progresso > 0 ? 'history-day history-day-progress' : 'history-day'}
                          style={{
                            gridColumnStart: index === 0 ? calendarDate(data).getUTCDay() + 1 : undefined,
                            backgroundColor: progresso > 0 ? getProgressColor(progresso) : undefined,
                          }}
                          title={`${data}: ${progresso}%`}>
                          {Number(data.slice(-2))}
                        </div>
                      ))}
                    </div>
                  </section>
              ))}

              <div className="history-legend">
                <div className="history-legend-item">
                  <div className="history-legend-box" style={{ backgroundColor: '#10b981' }} />
                  <span>100% Completo</span>
                </div>
                <div className="history-legend-item">
                  <div className="history-legend-box" style={{ backgroundColor: '#f59e0b' }} />
                  <span>50-99%</span>
                </div>
                <div className="history-legend-item">
                  <div className="history-legend-box" style={{ backgroundColor: '#ff9500' }} />
                  <span>25-49%</span>
                </div>
                <div className="history-legend-item">
                  <div className="history-legend-box" style={{ backgroundColor: '#ef4444' }} />
                  <span>&lt; 25%</span>
                </div>
              </div>
            </div>

            {/* Lista de Datas */}
            <div className="history-list">
              <h3>Progresso Registrado</h3>
              {canLoad && result?.range !== range ? (
                <p className="history-loading">Carregando histórico...</p>
              ) : history.length > 0 ? (
                <div className="history-dates">
                  {[...history].reverse()
                    .map((item) => (
                      <div key={item.data} className="history-date-item" style={{ borderLeft: `4px solid ${getProgressColor(item.progresso)}` }}>
                        <Calendar size={16} />
                        <div className="history-date-content">
                          <span className="history-date-label">
                            {fullDate.format(calendarDate(item.data))}
                          </span>
                          <span className="history-date-progress">
                            {item.progresso}%
                            {item.tipo === 'QUANTITATIVO' && ` (${item.valor ?? 0}/${item.metaValor}${item.unidade ? ' ' + item.unidade : ''})`}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="history-empty">Nenhuma conclusão registrada neste período.</p>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
