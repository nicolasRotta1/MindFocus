import { Bell, Flame } from 'lucide-react';
import './headerdashboard.css';
import { useProfile } from '../../routes/useProfile';
import { useEffect, useState } from 'react';
import { getHabits, getHabitStats } from '../../Services/HabitsService';
import { useNavigate } from 'react-router-dom';
import NotificationsService, { type NotificacaoDTO } from '../../Services/NotificationsService';

export default function HeaderDashboard() {
  const navigate = useNavigate();
  const { usuario: { nome: userName } } = useProfile();
  const [streak, setStreak] = useState<number | null>(null);
  const [showNotifDropdown, setShowNotifDropdown] = useState(false);
  const [notificacoes, setNotificacoes] = useState<NotificacaoDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [notificationError, setNotificationError] = useState(false);

  useEffect(() => {
    let mounted = true;
    getHabits().then(async habits => {
      if (!mounted) return;
      const streaks = await Promise.all(habits.map(h =>
        getHabitStats(h.id).then(stats => stats.streakAtual).catch(() => 0)
      ));
      if (mounted) setStreak(Math.max(0, ...streaks));
    }).catch(() => { if (mounted) setStreak(null); });

    NotificationsService.getUnreadCount()
      .then(count => { if (mounted) setUnreadCount(count); })
      .catch(() => { if (mounted) setNotificationError(true); });
    return () => { mounted = false; };
  }, []);

  const loadNotifications = async () => {
    try {
      const items = await NotificationsService.getNotifications();
      setNotificacoes(items);
      setUnreadCount(items.filter(item => !item.lida).length);
      setNotificationError(false);
    } catch {
      setNotificationError(true);
    }
  };

  const handleNotificacaoClick = () => {
    setShowNotifDropdown(!showNotifDropdown);
    if (!showNotifDropdown) void loadNotifications();
  };

  const handleMarkAsRead = async (notifId: string) => {
    if (!notificacoes.some(n => n.id === notifId && !n.lida)) return;
    try {
      await NotificationsService.markAsRead(notifId);
      await loadNotifications();
    } catch {
      setNotificationError(true);
    }
  };

  const handleAvatarClick = () => {
    navigate('/profile');
  };

  const sanitizeHtml = (html?: string) => {
    if (!html) return '';
    const div = document.createElement('div');
    // Interpret incoming string as HTML and extract only the textContent,
    // effectively stripping any tags (e.g. <strong>) before rendering.
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  };

  return (
    <header className="mf-header">
      <div>
        <h2 className="mf-header-title">Olá, {userName}</h2>
        <p className="mf-header-sub">Bem-vindo de volta ao seu espaço de hábitos</p>
      </div>

      <div className="mf-header-right">
        <div className="mf-streak" title={`${streak ?? '-'} dias de streak`}>
          <Flame size={16} />
          <span className="mf-streak-text">{streak ?? '-' } dias de streak</span>
        </div>

        <div style={{ position: 'relative' }}>
          <button 
            className="mf-icon-notif" 
            aria-label="Notificações"
            onClick={handleNotificacaoClick}
          >
            <Bell size={18} />
            <span 
              className="mf-notif-dot" 
              data-count={unreadCount > 0 ? unreadCount : undefined}
            />
          </button>

          {showNotifDropdown && (
            <div className="mf-notif-dropdown" role="menu" aria-label="Notificações">
              {notificationError ? (
                <div className="mf-notif-empty" role="alert">Notificações indisponíveis. Abra novamente para tentar.</div>
              ) : notificacoes.length === 0 ? (
                <div className="mf-notif-empty">Sem notificações</div>
              ) : (
                notificacoes.map(notif => (
                  <div
                    key={notif.id}
                    className="mf-notif-item"
                    onClick={() => handleMarkAsRead(notif.id)}
                  >
                    <div className="mf-notif-item-title">{notif.titulo}</div>
                    <div className="mf-notif-item-msg">{sanitizeHtml(notif.mensagem)}</div>
                    <div className="mf-notif-item-time">
                      {notif.criadaEm ? new Date(notif.criadaEm).toLocaleString() : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <button 
          className="mf-avatar"
          aria-label="Ir para perfil"
          onClick={handleAvatarClick}
        >
          {userName ? userName.charAt(0).toUpperCase() : 'U'}
        </button>
      </div>
    </header>
  );
}
