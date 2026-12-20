import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getNotifications, getUnreadCount, markAsRead, type NotificacaoDTO } from '../../services/notificationsService';

export default function NotificationBell({ revision }: { revision: number }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificacaoDTO[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [reading, setReading] = useState<string>();
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (open) {
          const list = await getNotifications();
          if (!active) return;
          setItems(list);
          setCount(list.filter(item => !item.lida).length);
        } else {
          const unread = await getUnreadCount();
          if (!active) return;
          setCount(unread);
        }
        setError(false);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [open, revision, refresh]);

  const read = async (id: string) => {
    if (reading) return;
    setReading(id);
    try {
      await markAsRead(id);
      setRefresh(current => current + 1);
    } catch {
      setError(true);
    } finally {
      setReading(undefined);
    }
  };

  return (
    <div className="mf-notifications"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button type="button" ref={trigger} className="icon mf-icon-notif" aria-label="Notificações"
        aria-expanded={open} aria-describedby="notification-count"
        onClick={() => { setLoading(!open); setOpen(!open); }}>
        <Bell size={18} />
        <span hidden id="notification-count">{error ? 'Indisponíveis' : count + ' não lidas'}</span>
        {!error && count > 0 && <span className="mf-notif-count" aria-hidden="true">{count}</span>}
      </button>

      {open && (
        <section tabIndex={-1} className="mf-notif-dropdown" aria-label="Notificações" aria-busy={loading}>
          <h3>Notificações</h3>
          {loading ? (
            <p className="mf-notif-empty">Carregando...</p>
          ) : error ? (
            <p className="mf-notif-empty" role="alert">Notificações indisponíveis. Abra novamente para tentar.</p>
          ) : items.length === 0 ? (
            <p className="mf-notif-empty">Ao criar, editar ou excluir um hábito, você verá um aviso aqui.</p>
          ) : (
            items.map(item => (
              <article tabIndex={-1} key={item.id} className="mf-notif-item" data-read={item.lida}>
                <strong>{item.titulo}</strong>
                <p>{item.mensagem}</p>
                <footer>
                  <time dateTime={item.criadaEm}>{new Date(item.criadaEm).toLocaleString('pt-BR')}</time>
                  {item.lida ? <span>Lida</span> : (
                    <button type="button" disabled={Boolean(reading)} onClick={event => {
                      event.currentTarget.closest('article')?.focus();
                      void read(item.id);
                    }}>
                      {reading === item.id ? 'Salvando...' : 'Marcar como lida'}
                    </button>
                  )}
                </footer>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}
