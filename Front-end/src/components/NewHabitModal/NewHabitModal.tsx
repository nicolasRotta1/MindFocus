import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { X } from 'lucide-react';
import './new-habit-modal.css';
import { createHabit, updateHabit } from '../../services/habitsService';
import { errorMessage } from '../../config/api';
import { frequencies, periodLabel, type HabitResponse, type HabitFrequency, type HabitType } from '../../services/habits';

interface Props {
  editing: HabitResponse | null;
  dayChanged: boolean;
  checkingDay: boolean;
  onRetry?: () => void;
  onReview?: () => void;
  onClose: () => void;
  onSaved: () => void;
  onConflict: (message: string) => void;
}

export default function NewHabitModal({ onClose, onSaved, onConflict, editing, dayChanged, checkingDay, onRetry, onReview }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState<HabitType>(editing?.tipo ?? 'SIM_NAO');
  const [frequency, setFrequency] = useState<HabitFrequency>(editing?.frequencia ?? 'DIARIO');
  const [unit, setUnit] = useState(editing?.unidade ?? '');
  const incompatible = editing?.registradoHoje && (
    tipo !== editing.tipo || (tipo === 'QUANTITATIVO' && unit.trim() !== (editing.unidade ?? ''))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const locked = saving || dayChanged || checkingDay || !!onRetry;

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.querySelector('input')?.focus();
    return () => modal.close();
  }, []);

  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (locked) return;
    const data = new FormData(ev.currentTarget);
    const payload = {
      nome: String(data.get('nome')).trim(),
      tipo,
      frequencia: frequency,
      ...(tipo === 'QUANTITATIVO' && {
        metaValor: Number(data.get('metaValor')),
        unidade: unit.trim(),
      }),
    };
    if (!payload.nome) {
      setError('Informe o nome do hábito.');
      return;
    }
    if (tipo === 'QUANTITATIVO' && (!payload.metaValor || payload.metaValor <= 0 || !Number.isFinite(payload.metaValor))) {
      setError('Informe uma meta maior que zero.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) await updateHabit(editing, payload, data.has('discardToday'));
      else await createHabit(payload);
      onSaved();
    } catch (err) {
      const message = errorMessage(err, 'Erro ao salvar hábito.');
      if (isAxiosError(err) && [404, 412].includes(err.response?.status ?? 0)) {
        onConflict(message);
        return;
      }
      setError(message);
      setSaving(false);
    }
  };

  return (
    <dialog ref={dialog} aria-labelledby="habit-title" onCancel={event => {
      event.preventDefault();
      if (!saving) onClose();
    }}>
      <div className="row">
        <h2 id="habit-title">{editing ? 'Editar hábito' : 'Novo hábito'}</h2>
        <button className="icon" onClick={onClose} aria-label="Fechar" disabled={saving}><X /></button>
      </div>
      <form onSubmit={submit} className="fields" aria-busy={saving}>
        {checkingDay && !saving && <p role="status">Atualizando o hábito…</p>}
        {onRetry && (
          <div>
            <p role="alert">Não foi possível conferir a versão atual do hábito.</p>
            <button type="button" className="btn" onClick={onRetry}>Tentar novamente</button>
          </div>
        )}
        {dayChanged && !saving && !checkingDay && !onRetry && (
          <div>
            <p role="alert">O dia mudou. Mantivemos seu rascunho.
              {onReview ? ' Confira os campos antes de salvar para hoje.' : ' Confira os dados atuais no painel antes de editar de novo.'}</p>
            {onReview && <button type="button" className="btn" onClick={() => { setError(''); onReview(); }}>Revisar para hoje</button>}
          </div>
        )}
        <label>Nome do hábito
          <input disabled={locked} id="habit-name" name="nome" defaultValue={editing?.nome} required maxLength={120} placeholder="Ex: Meditar" />
        </label>
        <fieldset disabled={locked}>
          <legend>Tipo de registro</legend>
          <div className="segment">
            <label><input type="radio" name="tipo" checked={tipo === 'SIM_NAO'} onChange={() => setTipo('SIM_NAO')} />Sim ou não</label>
            <label><input type="radio" name="tipo" checked={tipo === 'QUANTITATIVO'} onChange={() => setTipo('QUANTITATIVO')} />Quantitativo</label>
          </div>
        </fieldset>
        <div className="habit-goal" hidden={tipo !== 'QUANTITATIVO'}>
          <label>Meta
            <input id="habit-meta" name="metaValor" type="number" min="0" step="any" placeholder="10"
              defaultValue={editing?.metaValor} required={tipo === 'QUANTITATIVO'} disabled={locked || tipo !== 'QUANTITATIVO'} />
          </label>
          <label>Unidade
            <input disabled={locked} id="habit-unidade" name="unidade" maxLength={50} placeholder="páginas" value={unit} onChange={event => setUnit(event.target.value)} />
          </label>
        </div>
        <label>Frequência
          <select disabled={locked} name="frequencia" value={frequency} onChange={event => setFrequency(event.target.value as HabitFrequency)}>
            {Object.entries(frequencies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {frequency !== 'DIARIO' && (
          <small>{tipo === 'QUANTITATIVO' ? 'Um único total editável' : 'Uma conclusão'} por
            {frequency === 'SEMANAL' ? ' semana. Reinicia na segunda-feira.' : ' mês. Reinicia no dia 1.'}</small>
        )}
        {editing && frequency !== editing.frequencia && (
          <small>A nova frequência começa hoje e inicia outra sequência. Os períodos encerrados serão mantidos.
            {editing.registradoHoje && !incompatible && ' O registro atual passa para o novo período.'}</small>
        )}
        {incompatible && !dayChanged && (
          <label className="discard-today" key={frequency + tipo + unit.trim()}>
            <input type="checkbox" name="discardToday" disabled={locked} required />
            <span>Remover o registro {periodLabel[editing.frequencia]}{editing.valorHoje != null
              ? ` (${editing.valorHoje}${editing.unidade ? ' ' + editing.unidade : ''})` : ''} para mudar
              {tipo !== editing.tipo ? ' o tipo' : ' a unidade'}. Os períodos encerrados serão mantidos.</span>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" className="btn primary" disabled={locked}>
            {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar hábito'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
