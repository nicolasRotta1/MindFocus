import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Access from '../pages/Access/Access';
import Dashboard from '../pages/Dashboard/dashboard';
import LandingPage from '../pages/LandingPage/landingPage';
import Profile from '../pages/Profile/profile';
import HabitHistory from '../pages/HabitHistory/habithistory';
import { fetchCurrentUser, logout, type ProfileData } from '../Services/Auth';
import { useToken } from '../Services/session';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function PrivateRoutes() {
  const token = useToken();
  return token ? <Session key={token} /> : <Navigate to="/login" replace />;
}

function Session() {
  const [usuario, setUsuario] = useState<ProfileData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchCurrentUser(controller.signal).then(setUsuario).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt]);

  if (failed) {
    return (
      <main className="session-status">
        <p role="alert">Não foi possível carregar seu perfil. Verifique a conexão.</p>
        <button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Tentar novamente</button>
        <button onClick={logout}>Sair</button>
      </main>
    );
  }
  if (!usuario) return <p className="session-status" role="status">Carregando perfil...</p>;
  return <Outlet context={{ usuario, setUsuario }} />;
}

function PublicRoutes() {
  return useToken() ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicRoutes />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/landingPage" element={<LandingPage />} />
          <Route path="/login" element={<Access key="login" />} />
          <Route path="/cadastro" element={<Access key="signup" signup />} />
        </Route>
        <Route element={<PrivateRoutes />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/meus-habitos" element={<Navigate to="/dashboard" replace />} />
          <Route path="/rotina" element={<HabitHistory />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/habits/:id/history" element={<HabitHistory />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
