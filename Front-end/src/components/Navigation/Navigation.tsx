import { CalendarDays, House, LogOut, UserRound } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { logout } from '../../services/auth';
import type { ReactNode } from 'react';
import './navigation.css';

export function Brand({ home = '/' }: { home?: string }) {
  return <Link className="brand" to={home}><img src="/mark.svg" alt="" width="40" height="36" />MindFocus</Link>;
}

export default function Navigation({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <div className="wrap">
        <Brand home="/dashboard" />
        <nav aria-label="Principal">
          <NavLink to="/dashboard"><House />Hoje</NavLink>
          <NavLink to="/rotina"><CalendarDays />Rotina</NavLink>
        </nav>
        <div className="account">
          {children}
          <button className="icon" title="Perfil" aria-label="Perfil" onClick={() => navigate('/profile')}><UserRound /></button>
          <button className="icon" title="Sair" aria-label="Sair" onClick={logout}><LogOut /></button>
        </div>
      </div>
    </header>
  );
}
