import { Plus, Clock } from 'lucide-react';
import { putMany, useAll } from '../db/db';
import type { RoutineBlock } from '../types';
import { CATEGORIES } from '../types';
import { weekdayLong, weekdayShort, toMin, fmtDuration } from '../lib/dates';
import { Empty, Item, PageHead, RecordSheet, Section, toast, useEditor, type FieldDef } from '../ui/ui';
import { sum } from '../lib/format';

const fields: FieldDef[] = [
  { key: 'title', label: 'Nome do bloco', type: 'text', required: true, placeholder: 'Ex.: Trabalho, Academia, Estudo' },
  { key: 'weekdays', label: 'Dias da semana', type: 'chips', multi: true, options: [1, 2, 3, 4, 5, 6, 0].map((d) => ({ id: d as any, label: weekdayShort[d] })) },
  { key: 'start', label: 'Início', type: 'time', required: true },
  { key: 'end', label: 'Término', type: 'time', required: true },
  { key: 'category', label: 'Categoria', type: 'select', options: CATEGORIES.map((c) => ({ id: c, label: c })) },
  { key: 'note', label: 'Observação', type: 'textarea' },
];

export default function Routine() {
  const blocks = useAll<RoutineBlock>('routine') || [];
  const ed = useEditor<RoutineBlock>();
  const addWorkTemplate = async () => {
    await putMany('routine', [
      { title: 'Trabalho', weekdays: [1, 2, 3, 4, 5], start: '07:30', end: '12:00', category: 'Trabalho' },
      { title: 'Almoço', weekdays: [1, 2, 3, 4, 5], start: '12:00', end: '13:00', category: 'Pessoal' },
      { title: 'Trabalho', weekdays: [1, 2, 3, 4, 5], start: '13:00', end: '17:30', category: 'Trabalho' },
    ]);
    toast('Expediente adicionado — ajuste quando quiser');
  };
  const days = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="page">
      <PageHead title="Rotina semanal" back sub="Blocos fixos que aparecem na agenda. Nada fica travado: edite ou exclua quando a rotina mudar." actions={<button className="icon-btn accent" aria-label="Novo bloco" onClick={ed.create}><Plus size={22} /></button>} />
      {!blocks.length && (
        <div className="card">
          <Empty title="Sua rotina ainda está vazia" text="Crie blocos como trabalho, academia, estudo e igreja. Eles aparecem na agenda de cada dia." action={
            <div className="stack-sm"><button className="btn btn-primary" onClick={ed.create}>Criar bloco</button><button className="btn" onClick={addWorkTemplate}>Usar expediente seg–sex <span className="nowrap">07:30–17:30</span> <span className="nowrap">(almoço 12–13)</span></button></div>} />
        </div>
      )}
      {days.map((d) => {
        const list = blocks.filter((b) => b.weekdays?.includes(d)).sort((a, b) => toMin(a.start) - toMin(b.start));
        if (!list.length) return null;
        const total = sum(list.map((b) => toMin(b.end) - toMin(b.start)));
        return (
          <Section key={d} title={<span className="cap">{weekdayLong[d]}</span>} action={<span className="small muted">{fmtDuration(total)} ocupados</span>}>
            <div className="group">
              {list.map((b) => <Item key={b.id} icon={<Clock size={16} />} title={b.title} sub={`${b.start}–${b.end}${b.category ? ' · ' + b.category : ''}`} onClick={() => ed.edit(b)} chevron />)}
            </div>
          </Section>
        );
      })}
      {blocks.length > 0 && <p className="small muted mt-lg">Sábado com escala variável? Cadastre como compromisso na agenda em vez de bloco fixo.</p>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="routine" title={ed.rec ? 'Editar bloco' : 'Novo bloco'} fields={fields} initial={ed.rec} defaults={{ weekdays: [1, 2, 3, 4, 5] }} what="este bloco" />
    </div>
  );
}
