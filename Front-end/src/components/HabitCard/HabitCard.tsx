import { useRef, useState, type FormEvent } from 'react';
import { Check, History, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCreationDate } from '../../calendar';
import { frequencies, periodLabel, streakLabel, type HabitResponse } from '../../services/habits';
import { concludeHabit, unconcludeHabit } from '../../services/habitsService';
import './habit-card.css';

interface Props {
  habit: HabitResponse;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onSave: (operation: () => Promise<unknown>) => Promise<boolean>;
}

export default function HabitCard({ habit, busy, onEdit, onDelete, onSave }: Props) {
  const { id, nome, tipo, frequencia, criadoEm, streakAtual, concluido, valorHoje, metaValor, unidade, progresso } = habit;
  const quantitative = tipo === 'QUANTITATIVO';
  const [draft, setDraft] = useState<{ revision: string; value: string; unit?: string }>();
  const activeDraft = draft?.revision === habit.revisao ? draft : undefined;
  const recordButton = useRef<HTMLButtonElement>(null);

  const stopRecording = () => {
    setDraft(undefined);
    requestAnimationFrame(() => recordButton.current?.focus());
  };

  const record = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !activeDraft) return;
    const saved = await onSave(() => concludeHabit(habit, Number(activeDraft.value)));
    if (saved) stopRecording();
  };

  return (
    <article className="surface habit" aria-labelledby={'name-' + id}>
      <div className="habit-heading">
        <h3 id={'name-' + id}>{nome}</h3>
        {concluido && <strong><Check />Concluído</strong>}
      </div>
      <div className="details">
        <span>{frequencies[frequencia]}{frequencia !== 'DIARIO' && ' · até ' + formatCreationDate(habit.fimPeriodo)}</span>
        <span>Desde {formatCreationDate(criadoEm)}</span>
        <span>{streakLabel(streakAtual, frequencia)}</span>
      </div>
      {quantitative && (
        <div className="quantity">
          <div className="row">
            <div>
              <strong className="mf-quant-value">{valorHoje ?? 0} {unidade}</strong>{' '}
              <span className="mf-quant-meta">/ {metaValor} {unidade}</span>
            </div>
            <b className="mf-quant-percent">{progresso}%</b>
          </div>
          <div className="track"><div style={{ width: progresso + '%' }} /></div>
        </div>
      )}
      {draft && !activeDraft && quantitative && (
        <p role="alert">O dia ou o registro mudou. Confira o total antes de registrar novamente.
          {' '}Seu rascunho anterior era {draft.value || '—'} {draft.unit}.{' '}
          <button type="button" onClick={stopRecording}>Descartar rascunho</button>
        </p>
      )}
      <div className="row controls">
        {activeDraft ? (
          <form className="actions" onSubmit={record} onKeyDown={event => {
            if (!busy && event.key === 'Escape') stopRecording();
          }}>
            <label>Total {periodLabel[frequencia]} {unidade && '(' + unidade + ')'}
              <input type="number" name="valor" autoFocus min="0" step="any" value={activeDraft.value} disabled={busy}
                onChange={event => setDraft({ ...activeDraft, value: event.target.value })} required />
            </label>
            <button type="submit" className="btn primary" disabled={busy}>Confirmar</button>
            <button type="button" onClick={stopRecording} disabled={busy}>Cancelar</button>
          </form>
        ) : quantitative ? (
          <div className="actions">
            <button className="btn" ref={recordButton} disabled={busy} onClick={() => setDraft({ revision: habit.revisao, value: String(valorHoje ?? ''), unit: unidade })}>
              {!habit.registradoHoje ? <><Plus />Registrar progresso</> : 'Corrigir progresso'}
            </button>
            {habit.registradoHoje && (
              <button className="icon" aria-label="Desregistrar" title="Desregistrar" disabled={busy}
                onClick={() => onSave(() => unconcludeHabit(habit))}><RotateCcw /></button>
            )}
          </div>
        ) : (
          <button className="btn" disabled={busy} onClick={() => onSave(() => concluido ? unconcludeHabit(habit) : concludeHabit(habit))}>
            {concluido ? <><RotateCcw />Desconcluir</> : <><Check />Concluir</>}
          </button>
        )}
        <div className="tools">
          <Link className="icon" to={'/habits/' + id + '/history'} title="Ver Histórico" aria-label="Ver histórico"><History /></Link>
          <button className="icon" title="Editar" disabled={busy} onClick={onEdit}><Pencil /></button>
          <button className="icon danger" title="Excluir" disabled={busy} onClick={onDelete}><Trash2 /></button>
        </div>
      </div>
    </article>
  );
}
