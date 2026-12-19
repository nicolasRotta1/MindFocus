import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { frequencies, type HabitResponse } from '../../Services/habits';
import './habitofilter.css';

export type Filters = Partial<Pick<HabitResponse, 'tipo' | 'frequencia' | 'status'>>;

interface Props {
  value: Filters;
  onChange: (filters: Filters) => void;
}

export default function HabitoFilter({ value, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const count = Object.values(value).filter(Boolean).length;
  const change = (key: keyof Filters, selection: string) => onChange({ ...value, [key]: selection || undefined });

  return (
    <div className="filters">
      <div className="row">
        <h2>Meus hábitos</h2>
        <button aria-expanded={expanded} aria-controls="filters" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal />Filtros{count > 0 && ' (' + count + ')'}
        </button>
      </div>
      <div id="filters" hidden={!expanded}>
        <label>Status
          <select value={value.status ?? ''} onChange={event => change('status', event.target.value)}>
            <option value="">Todos</option>
            <option value="PENDENTE">Pendente</option>
            <option value="CONCLUIDO">Concluído</option>
          </select>
        </label>
        <label>Tipo
          <select value={value.tipo ?? ''} onChange={event => change('tipo', event.target.value)}>
            <option value="">Todos</option>
            <option value="SIM_NAO">Sim ou não</option>
            <option value="QUANTITATIVO">Quantitativo</option>
          </select>
        </label>
        <label>Frequência
          <select value={value.frequencia ?? ''} onChange={event => change('frequencia', event.target.value)}>
            <option value="">Todas</option>
            {Object.entries(frequencies).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button onClick={() => onChange({})}>Limpar</button>
      </div>
    </div>
  );
}
