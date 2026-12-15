import { useState } from 'react';
import { CheckCircle, XCircle, Edit2, Trash2, History } from 'lucide-react';
import './habitcard.css';
import { useNavigate } from 'react-router-dom';
import type { HabitResponse } from '../../Types';

interface Props extends HabitResponse {
  saving: boolean;
  onConclude?: (id: string | number, valor?: number) => Promise<void>;
  onUnconclude?: (id: string | number) => Promise<void>;
  onEdit?: (habit: HabitResponse) => void;
  onDelete?: (id: string | number) => Promise<void>;
}

export default function HabitCardQuantitativo(props: Props) {
  const navigate = useNavigate();
  const {
    id,
    nome,
    tipo,
    frequencia,
    status = 'PENDENTE',
    criadoEm,
    streakAtual,
    concluido,
    valorHoje,
    saving,
    progresso = 0,
    metaValor = 0,
    unidade = '',
    onConclude,
    onUnconclude,
    onEdit,
    onDelete,
  } = props;

  const [showInput, setShowInput] = useState(false);
  const [inputValue, setInputValue] = useState<string>('');

  function formatDate(d?: string | null): string {
    if (!d) return '-';
    const date = new Date(d);
    if (!isNaN(date.getTime())) return date.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
    return '-';
  }

  const createdAtText = formatDate(criadoEm);

  return (
    <article className="mf-card">
      <div className="mf-top">
        <div>
          <div className="mf-title-row">
            <h3 className="mf-title">{nome}</h3>
            <span className={`mf-status-dot ${status === 'CONCLUIDO' ? 'mf-status-green' : status === 'ATRASADO' ? 'mf-status-gray' : 'mf-status-green'}`} title={status}></span>
          </div>

          <div className="mf-meta">
            <span className="mf-type-badge mf-type-blue">
              <span className="mf-type-text">{tipo}</span>
            </span>

            <span className="mf-frequency-badge">{frequencia}</span>

            <span className="mf-start-text">Desde {createdAtText}</span>
          </div>

          <div className="mf-habit-stats">
            <small>Streak: {streakAtual} dias</small>
            <small>{concluido ? '✅ Concluído hoje' : '— Ainda não'}</small>
          </div>

          <div className="mf-quant-progress">
            <div className="mf-quant-row">
              <div className="mf-quant-value">{valorHoje ?? 0} {unidade || ''}</div>
              <div className="mf-quant-meta">/ {metaValor ?? '-'} {unidade || ''}</div>
            </div>
            <div className="mf-quant-bar">
              <div className="mf-quant-fill" style={{ width: `${progresso}%` }} />
            </div>
            <div className="mf-quant-percent">{progresso}%</div>
          </div>
        </div>
      </div>

      <div className="mf-actions">
        <div className="mf-quant-actions-container">
          {showInput ? (
            <form
              className="mf-quant-input-group"
              onSubmit={ev => {
                ev.preventDefault();
                if (!saving && inputValue !== '') void onConclude?.(id, Number(inputValue));
              }}
            >
              <input
                type="number"
                aria-label="Valor registrado hoje"
                min="0"
                step="any"
                required
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                placeholder="Valor"
                className="mf-quant-input-field"
                autoFocus
              />
              <span className="mf-quant-unit">{unidade}</span>
              <button type="submit" className="mf-btn mf-btn-success" disabled={saving}>
                <CheckCircle size={16} />
                Confirmar
              </button>
              <button type="button" className="mf-btn mf-btn-secondary" onClick={() => setShowInput(false)}>
                Cancelar
              </button>
            </form>
          ) : (
            <>
              <button
                className="mf-btn mf-btn-success"
                disabled={saving}
                onClick={() => {
                  setInputValue(String(valorHoje ?? ''));
                  setShowInput(true);
                }}
              >
                <CheckCircle size={16} />
                {valorHoje == null ? 'Registrar Progresso' : 'Corrigir progresso'}
              </button>
              {(valorHoje != null || concluido) && (
                <button className="mf-btn mf-btn-secondary" disabled={saving} onClick={() => onUnconclude?.(id)}>
                  <XCircle size={16} />
                  Desregistrar
                </button>
              )}
            </>
          )}
        </div>

        <button className="mf-icon-btn" onClick={() => navigate(`/habits/${id}/history`)} title="Ver Histórico">
          <History size={16} />
        </button>

        <button className="mf-icon-btn" onClick={() => onEdit && onEdit(props)} title="Editar">
          <Edit2 size={16} />
        </button>

        <button className="mf-icon-btn mf-delete" onClick={async () => onDelete && (await onDelete(id))} title="Excluir">
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}
