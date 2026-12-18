import { Flame } from 'lucide-react';
import './headerdashboard.css';
import { useProfile } from '../../routes/useProfile';
import { useNavigate } from 'react-router-dom';
import NotificationBell from './NotificationBell';

export default function HeaderDashboard({ streak, revision }: { streak?: number; revision: number }) {
  const navigate = useNavigate();
  const { usuario: { nome: userName } } = useProfile();
  const handleAvatarClick = () => {
    navigate('/profile');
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

        <NotificationBell revision={revision} />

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
