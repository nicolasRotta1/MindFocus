import { Plus } from 'lucide-react';
import { calendarDate, fullDate } from '../../calendar';
import { useProfile } from '../../routes/useProfile';
import type { DashboardUsuario } from '../../services/habits';
import './dashboard-header.css';

interface Props {
  summary: DashboardUsuario;
  busy: boolean;
  onAdd: () => void;
}

export default function DashboardHeader({ summary, busy, onAdd }: Props) {
  const { usuario } = useProfile();
  const { dataConsulta, totalHabitos, concluidosHoje, percentualHoje } = summary;
  return (
    <header className="today">
      <div>
        <time className="kicker" dateTime={dataConsulta}>{fullDate.format(calendarDate(dataConsulta))}</time>
        <h1 className="mf-header-title">Olá, {usuario.nome}</h1>
        {totalHabitos > 0 && (
          <div className="daily" role="status">
            <div className="row">
              <span>Metas atuais atingidas <b>{concluidosHoje} de {totalHabitos}</b></span>
              <strong>{percentualHoje}%</strong>
            </div>
            <div className="track"><div style={{ width: percentualHoje + '%' }} /></div>
          </div>
        )}
        <button className="btn primary" onClick={onAdd} disabled={busy}><Plus />Adicionar hábito</button>
      </div>
    </header>
  );
}
