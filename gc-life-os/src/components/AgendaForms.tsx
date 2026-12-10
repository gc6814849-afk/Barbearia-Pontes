import { useEffect, useState } from 'react';
import { put, useAll } from '../db/db';
import type { CalEvent, Project, Task } from '../types';
import { CATEGORIES } from '../types';
import { recurrenceLabel, weekdayShort, type Recurrence, today, dow } from '../lib/dates';
import { PRIORITY, REMINDERS } from '../lib/agenda';
import { Chips, confirmRemove, Field, Seg, Sheet, Switch, toast } from '../ui/ui';

function RecurrenceField({ value, onChange, start }: { value?: Recurrence | null; onChange: (r: Recurrence | null) => void; start?: string }) {
  const freq = value?.freq || 'none';
  return (
    <div className="field">
      <span>Repetir</span>
      <Seg value={freq} onChange={(f) => onChange(f === 'none' ? null : { freq: f as Recurrence['freq'], interval: value?.interval || 1, weekdays: f === 'weekly' ? value?.weekdays?.length ? value.weekdays : [dow(start || today())] : undefined })}
        options={[{ id: 'none', label: 'Não' }, { id: 'daily', label: 'Diária' }, { id: 'weekly', label: 'Semanal' }, { id: 'monthly', label: 'Mensal' }, { id: 'yearly', label: 'Anual' }]} />
      {value?.freq === 'weekly' && (
        <Chips multi value={(value.weekdays || []).map(String)} onChange={(w: string[]) => onChange({ ...value, weekdays: w.map(Number) })} options={weekdayShort.map((d, i) => ({ id: String(i), label: d }))} />
      )}
      {value && (
        <div className="form-row">
          <label className="field"><span>A cada</span><input className="input" type="number" min={1} value={value.interval || 1} onChange={(e) => onChange({ ...value, interval: Math.max(1, Number(e.target.value) || 1) })} /></label>
          <label className="field"><span>Até (opcional)</span><input className="input" type="date" value={value.until || ''} onChange={(e) => onChange({ ...value, until: e.target.value || undefined })} /></label>
        </div>
      )}
      {value && <em className="hint" style={{ fontStyle: 'normal' }}>{recurrenceLabel(value)}</em>}
    </div>
  );
}

export function TaskSheet({ open, onClose, task, defaults }: { open: boolean; onClose: () => void; task?: Task | null; defaults?: Partial<Task> }) {
  const projects = useAll<Project>('projects');
  const [v, setV] = useState<Partial<Task>>({});
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setV(task ? { ...task } : { priority: 2, due: today(), ...defaults }); setErr(''); } }, [open, task?.id]);
  const set = (k: keyof Task, x: any) => setV((p) => ({ ...p, [k]: x }));
  const save = async () => {
    if (!v.title?.trim()) return setErr('Dê um nome para a tarefa.');
    if (v.recurrence && !v.due) return setErr('Tarefas recorrentes precisam de uma data inicial.');
    await put('tasks', { ...v, title: v.title.trim(), done: !!v.done });
    toast(task ? 'Tarefa atualizada' : 'Tarefa criada');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={task ? 'Editar tarefa' : 'Nova tarefa'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>}>
      <div className="form">
        <input className="input" style={{ fontSize: 18, fontWeight: 550 }} placeholder="O que precisa ser feito?" value={v.title || ''} onChange={(e) => set('title', e.target.value)} autoFocus={!task} />
        <div className="form-row">
          <Field label="Data"><input className="input" type="date" value={v.due || ''} onChange={(e) => set('due', e.target.value || undefined)} /></Field>
          <Field label="Horário"><input className="input" type="time" value={v.dueTime || ''} onChange={(e) => set('dueTime', e.target.value || undefined)} /></Field>
        </div>
        <div className="field"><span>Prioridade</span><Seg block value={String(v.priority || 2)} onChange={(x) => set('priority', Number(x))} options={PRIORITY} /></div>
        <div className="field"><span>Categoria</span><Chips value={v.category || ''} onChange={(x: string) => set('category', x === v.category ? undefined : x)} options={CATEGORIES.map((c) => ({ id: c, label: c }))} /></div>
        <RecurrenceField value={v.recurrence} start={v.due} onChange={(r) => set('recurrence', r)} />
        <Field label="Lembrete"><select className="select" value={v.reminderMin == null ? '' : String(v.reminderMin)} onChange={(e) => set('reminderMin', e.target.value === '' ? null : Number(e.target.value))}>{REMINDERS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
        {!!projects?.length && (
          <Field label="Projeto"><select className="select" value={v.projectId || ''} onChange={(e) => set('projectId', e.target.value || undefined)}><option value="">Nenhum</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        )}
        <Field label="Observações"><textarea className="textarea" value={v.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        {err && <div className="notice neg">{err}</div>}
        {task && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmRemove('tasks', task, 'esta tarefa')) onClose(); }}>Excluir tarefa</button>}
      </div>
    </Sheet>
  );
}

export function EventSheet({ open, onClose, event, defaults }: { open: boolean; onClose: () => void; event?: CalEvent | null; defaults?: Partial<CalEvent> }) {
  const [v, setV] = useState<Partial<CalEvent>>({});
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setV(event ? { ...event } : { date: today(), start: '19:00', end: '20:00', ...defaults }); setErr(''); } }, [open, event?.id]);
  const set = (k: keyof CalEvent, x: any) => setV((p) => ({ ...p, [k]: x }));
  const save = async () => {
    if (!v.title?.trim()) return setErr('Dê um nome para o compromisso.');
    if (!v.date) return setErr('Escolha a data.');
    if (!v.allDay && v.start && v.end && v.end < v.start) return setErr('O término precisa ser depois do início.');
    await put('events', { ...v, title: v.title.trim() });
    toast(event ? 'Compromisso atualizado' : 'Compromisso criado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={event ? 'Editar compromisso' : 'Novo compromisso'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>}>
      <div className="form">
        <input className="input" style={{ fontSize: 18, fontWeight: 550 }} placeholder="Nome do compromisso" value={v.title || ''} onChange={(e) => set('title', e.target.value)} autoFocus={!event} />
        <Field label="Data"><input className="input" type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} /></Field>
        <div className="row-between"><span className="field"><span>Dia inteiro</span></span><Switch checked={!!v.allDay} onChange={(x) => set('allDay', x)} label="Dia inteiro" /></div>
        {!v.allDay && (
          <div className="form-row">
            <Field label="Início"><input className="input" type="time" value={v.start || ''} onChange={(e) => set('start', e.target.value)} /></Field>
            <Field label="Término"><input className="input" type="time" value={v.end || ''} onChange={(e) => set('end', e.target.value)} /></Field>
          </div>
        )}
        <div className="field"><span>Categoria</span><Chips value={v.category || ''} onChange={(x: string) => set('category', x === v.category ? undefined : x)} options={CATEGORIES.map((c) => ({ id: c, label: c }))} /></div>
        <Field label="Local"><input className="input" value={v.location || ''} onChange={(e) => set('location', e.target.value)} /></Field>
        <RecurrenceField value={v.recurrence} start={v.date} onChange={(r) => set('recurrence', r)} />
        <Field label="Lembrete"><select className="select" value={v.reminderMin == null ? '' : String(v.reminderMin)} onChange={(e) => set('reminderMin', e.target.value === '' ? null : Number(e.target.value))}>{REMINDERS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></Field>
        <Field label="Observações"><textarea className="textarea" value={v.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        {err && <div className="notice neg">{err}</div>}
        {event && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmRemove('events', event, 'este compromisso')) onClose(); }}>Excluir compromisso</button>}
      </div>
    </Sheet>
  );
}
