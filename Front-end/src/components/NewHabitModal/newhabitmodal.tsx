import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import './newhabitmodal.css';
import { createHabit, updateHabit } from '../../Services/HabitsService';
import { errorMessage } from '../../config/api';
import { frequencies, type HabitResponse, type HabitFrequency, type HabitType } from '../../Services/habits';

interface Props {
  editing: HabitResponse | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function NewHabitModal({ onClose, onSaved, editing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState<HabitType>(editing?.tipo ?? 'SIM_NAO');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.querySelector('input')?.focus();
    return () => modal.close();
  }, []);

  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (saving) return;
    const data = new FormData(ev.currentTarget);
    const payload = {
      nome: String(data.get('nome')).trim(),
      tipo,
      frequencia: data.get('frequencia') as HabitFrequency,
      ...(tipo === 'QUANTITATIVO' && {
        metaValor: Number(data.get('metaValor')),
        unidade: String(data.get('unidade')).trim(),
      }),
    };
    if (!payload.nome) {
      setError('Informe o nome do hábito.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) await updateHabit(editing.id, payload);
      else await createHabit(payload);
      onSaved();
    } catch (err) {
      setError(errorMessage(err, 'Erro ao salvar hábito.'));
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
      <form onSubmit={submit} className="fields">
        <label>Nome do hábito
          <input id="habit-name" name="nome" defaultValue={editing?.nome} required maxLength={120} placeholder="Ex: Meditar" />
        </label>
        <fieldset>
          <legend>Tipo de registro</legend>
          <div className="segment">
            <label><input type="radio" name="tipo" checked={tipo === 'SIM_NAO'} onChange={() => setTipo('SIM_NAO')} />Sim ou não</label>
            <label><input type="radio" name="tipo" checked={tipo === 'QUANTITATIVO'} onChange={() => setTipo('QUANTITATIVO')} />Quantitativo</label>
          </div>
        </fieldset>
        <div className="habit-goal" hidden={tipo !== 'QUANTITATIVO'}>
          <label>Meta
            <input id="habit-meta" name="metaValor" type="number" min="0.1" step="0.1" placeholder="10"
              defaultValue={editing?.metaValor} required={tipo === 'QUANTITATIVO'} disabled={tipo !== 'QUANTITATIVO'} />
          </label>
          <label>Unidade
            <input id="habit-unidade" name="unidade" maxLength={50} placeholder="páginas" defaultValue={editing?.unidade} />
          </label>
        </div>
        <label>Frequência
          <select name="frequencia" defaultValue={editing?.frequencia ?? 'DIARIO'}>
            {Object.entries(frequencies).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar hábito'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
