import type { CalEvent, RoutineBlock, Task } from '../types';
import { dow, nextOccurrence, occursOn, today, toMin } from './dates';
import { patch, put } from '../db/db';

export type AgendaItem =
  | { kind: 'task'; id: string; title: string; time?: string; task: Task; late: boolean }
  | { kind: 'event'; id: string; title: string; time?: string; end?: string; event: CalEvent }
  | { kind: 'routine'; id: string; title: string; time: string; end: string; block: RoutineBlock };

export function itemsForDay(date: string, d: { tasks?: Task[]; events?: CalEvent[]; routine?: RoutineBlock[] }, opts: { routine?: boolean; done?: boolean } = {}) {
  const out: AgendaItem[] = [];
  const t = today();
  for (const k of d.tasks || []) {
    if (k.due !== date) continue;
    if (!opts.done && k.done) continue;
    out.push({ kind: 'task', id: k.id, title: k.title, time: k.dueTime, task: k, late: !k.done && date < t });
  }
  for (const e of d.events || []) if (occursOn(e.date, e.recurrence, date)) out.push({ kind: 'event', id: e.id, title: e.title, time: e.allDay ? undefined : e.start, end: e.end, event: e });
  if (opts.routine) for (const b of d.routine || []) if (b.weekdays.includes(dow(date))) out.push({ kind: 'routine', id: b.id, title: b.title, time: b.start, end: b.end, block: b });
  return out.sort((a, b) => (a.time ? toMin(a.time) : -1) - (b.time ? toMin(b.time) : -1) || (a.kind === 'task' && b.kind === 'task' ? (a.task.priority || 3) - (b.task.priority || 3) : 0));
}

export const overdueTasks = (tasks: Task[], ref = today()) => tasks.filter((k) => !k.done && k.due && k.due < ref).sort((a, b) => a.due!.localeCompare(b.due!));
export const undatedTasks = (tasks: Task[]) => tasks.filter((k) => !k.done && !k.due);

/** Conclui uma tarefa. Se for recorrente, cria automaticamente a próxima ocorrência. */
export async function completeTask(k: Task, done: boolean): Promise<string | null> {
  await patch('tasks', k.id, { done, doneAt: done ? Date.now() : undefined });
  if (done && k.recurrence && k.due) {
    const next = nextOccurrence(k.due, k.recurrence, k.due);
    if (next) {
      const { id, createdAt, updatedAt, done: _d, doneAt, ...rest } = k as any;
      await put('tasks', { ...rest, due: next, done: false, seriesStart: (k as any).seriesStart || k.due });
      return next;
    }
  }
  return null;
}

export const PRIORITY = [
  { id: '1', label: 'Alta' },
  { id: '2', label: 'Média' },
  { id: '3', label: 'Baixa' },
];
export const REMINDERS = [
  { id: '', label: 'Sem lembrete' },
  { id: '0', label: 'Na hora' },
  { id: '10', label: '10 min antes' },
  { id: '30', label: '30 min antes' },
  { id: '60', label: '1 hora antes' },
  { id: '1440', label: '1 dia antes' },
];
