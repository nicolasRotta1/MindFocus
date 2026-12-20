import { useEffect, useState } from 'react';
import { Sprout } from 'lucide-react';
import { useDayRollover } from '../../useDayRollover';
import {
  getHabits, deleteHabit, getDashboardUsuario,
} from '../../Services/HabitsService';
import { errorMessage } from '../../config/api';
import type { HabitResponse } from '../../Services/habits';
import Navigation from '../../components/Navigation/Navigation';
import HabitCard from '../../components/HabitCard/habitcard';
import ProgressSection from '../../components/ProgressSection/progresssection';
import NewHabitModal from '../../components/NewHabitModal/newhabitmodal';
import HeaderDashboard from '../../components/HeaderDashboard/headerdashboard';
import NotificationBell from '../../components/HeaderDashboard/NotificationBell';
import HabitoFilter, { type Filters } from '../../components/HabitoFilter/habitofilter';
import './dashboard.css';

async function loadDashboard(revision: number) {
  // Se a meia-noite separar as respostas, repetir o par uma vez antes de exibir os cartões.
  for (let attempt = 0; attempt < 2; attempt++) {
    const [habits, { summary, nextDay }] = await Promise.all([
      getHabits(),
      getDashboardUsuario().then(summary => ({ summary, nextDay: Date.now() + summary.msAteProximoDia })),
    ]);
    if (habits.every(habit => habit.dataConsulta === summary.dataConsulta) && nextDay > Date.now()) {
      return { habits, summary, revision, nextDay };
    }
  }
  throw new Error('Datas inconsistentes no painel.');
}

export default function Dashboard() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadDashboard>>>();
  const [revision, setRevision] = useState(0);
  const [notificationRevision, setNotificationRevision] = useState(0);
  const [filters, setFilters] = useState<Filters>({});
  // undefined fecha o formulário, null abre um hábito novo.
  const [editing, setEditing] = useState<HabitResponse | null>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadDashboard(revision).then(result => {
      if (active) setData(result);
    }).catch(() => {
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [revision]);

  const refresh = () => {
    setBusy(true);
    setFailed(false);
    setRevision(current => current + 1);
  };

  useDayRollover(busy || failed ? undefined : data?.nextDay, () => {
    setError('');
    refresh();
  });

  const current = editing && data?.habits.find(habit => habit.id === editing.id);
  const dayChanged = !!editing && editing.dataConsulta !== data?.summary.dataConsulta;
  // Só reutilizar uma edição em outro dia se a configuração de origem continuar igual.
  const canReview = editing && current && editing.nome === current.nome && editing.tipo === current.tipo
    && editing.frequencia === current.frequencia && editing.metaValor === current.metaValor
    && editing.unidade === current.unidade;

  const save = async (operation: () => Promise<unknown>, deleting = false) => {
    if (busy || failed) return false;
    setBusy(true);
    setError('');
    try {
      await operation();
      if (deleting) setNotificationRevision(current => current + 1);
      return true;
    } catch (err) {
      setError(errorMessage(err, deleting ? 'Erro ao excluir hábito.' : 'Erro ao registrar progresso.'));
      return false;
    } finally {
      refresh();
    }
  };

  const shown = data?.habits.filter(habit =>
    (!filters.status || habit.status === filters.status) &&
    (!filters.frequencia || habit.frequencia === filters.frequencia) &&
    (!filters.tipo || habit.tipo === filters.tipo)
  );

  return (
    <>
      <Navigation><NotificationBell revision={notificationRevision} /></Navigation>
      <main className="wrap dashboard">
        {failed && (
          <div className="surface">
            <p role="alert">Não foi possível atualizar os hábitos. Confira sua conexão.</p>
            <button onClick={refresh}>Tentar novamente</button>
          </div>
        )}
        {!data ? !failed && <p role="status">Carregando hábitos…</p> : (
          <>
            <HeaderDashboard summary={data.summary} busy={busy || failed} onAdd={() => setEditing(null)} />
            <div className="dashboard-columns">
              <section aria-busy={busy || failed}>
                <HabitoFilter value={filters} onChange={setFilters} />
                {error && <p role="alert">{error}</p>}
                {shown?.map(habit => (
                  <HabitCard key={habit.id + '-' + habit.tipo} habit={habit} busy={busy || failed} onEdit={() => setEditing(habit)}
                    onSave={save} onDelete={() => {
                      if (confirm('Excluir “' + habit.nome + '” e todos os seus registros?')) {
                        void save(() => deleteHabit(habit), true);
                      }
                    }} />
                ))}
                {!data.habits.length ? (
                  <div className="surface empty">
                    <Sprout />
                    <h3>O que você quer fazer hoje?</h3>
                    <p>Comece com algo pequeno, como ler dez páginas ou fazer uma caminhada.</p>
                    <button onClick={() => setEditing(null)} disabled={busy || failed}>Criar meu primeiro hábito</button>
                  </div>
                ) : !shown?.length && (
                  <div className="surface empty">
                    <p>Nenhum hábito corresponde aos filtros.</p>
                    <button onClick={() => setFilters({})}>Limpar filtros</button>
                  </div>
                )}
              </section>
              <ProgressSection key={data.revision} summary={data.summary} />
            </div>
          </>
        )}
      </main>
      {editing !== undefined && (
        <NewHabitModal editing={editing} dayChanged={dayChanged}
          checkingDay={!!editing && busy} onRetry={editing && failed ? refresh : undefined}
          onReview={canReview ? () => setEditing(current) : undefined}
          onClose={() => setEditing(undefined)}
          onConflict={message => {
            setEditing(undefined);
            setFilters({});
            setError(message);
            refresh();
          }}
          onSaved={() => {
            setEditing(undefined);
            setFilters({});
            setError('');
            setNotificationRevision(current => current + 1);
            refresh();
          }} />
      )}
    </>
  );
}
