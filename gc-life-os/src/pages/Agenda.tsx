import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, CalendarClock, Repeat, Clock, Flag } from 'lucide-react';
import { useAll } from '../db/db';
import type { CalEvent, RoutineBlock, Task } from '../types';
import { CATEGORIES } from '../types';
import { addD, addM, fmt, fmtLong, iso, monthRange, parse, today, weekRange, weekdayShort, daysInRange, fmtShort } from '../lib/dates';
import { completeTask, itemsForDay, overdueTasks, undatedTasks, type AgendaItem } from '../lib/agenda';
import { Check, Chips, Empty, PageHead, Section, Seg, Sheet, toast, useEditor, Switch } from '../ui/ui';
import { EventSheet, TaskSheet } from '../components/AgendaForms';
import { startOfMonth, startOfWeek } from 'date-fns';

type View = 'dia' | 'semana' | 'mes' | 'ano';

export function AgendaRow({ it, onTask, onEvent }: { it: AgendaItem; onTask: (t: Task) => void; onEvent: (e: CalEvent) => void }) {
  if (it.kind === 'task') {
    const k = it.task;
    return (
      <div className={`item has-icon ${k.done ? 'done' : ''}`} onClick={() => onTask(k)} role="button" tabIndex={0}>
        <Check checked={!!k.done} label={`Concluir ${k.title}`} onChange={async (v) => { const next = await completeTask(k, v); if (v) toast(next ? `Concluída · próxima em ${fmtShort(next)}` : 'Tarefa concluída', { label: 'Desfazer', run: () => completeTask({ ...k, recurrence: null }, false) }); }} />
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="t" style={{ display: 'block' }}>{k.title}</span>
          <span className="s row wrap" style={{ gap: 6 }}>
            {it.late && <span className="neg">Atrasada · {fmtShort(k.due!)}</span>}
            {k.dueTime && <span>{k.dueTime}</span>}
            {k.category && <span>{k.category}</span>}
            {k.recurrence && <Repeat size={12} />}
            {k.priority === 1 && <span className="row accent" style={{ gap: 2 }}><Flag size={12} />Alta</span>}
          </span>
        </span>
      </div>
    );
  }
  if (it.kind === 'event') {
    const e = it.event;
    return (
      <button className="item has-icon" onClick={() => onEvent(e)}>
        <span className="ico ico-accent"><CalendarClock size={16} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="t" style={{ display: 'block' }}>{e.title}</span>
          <span className="s">{e.allDay ? 'Dia inteiro' : `${e.start || ''}${e.end ? '–' + e.end : ''}`}{e.location ? ` · ${e.location}` : ''}{e.recurrence ? ' · recorrente' : ''}</span>
        </span>
      </button>
    );
  }
  return (
    <div className="item has-icon static" style={{ opacity: 0.75 }}>
      <span className="ico"><Clock size={16} /></span>
      <span className="grow"><span className="t" style={{ display: 'block' }}>{it.title}</span><span className="s">{it.time}–{it.end} · rotina</span></span>
    </div>
  );
}

export default function Agenda() {
  const nav = useNavigate();
  const tasks = useAll<Task>('tasks') || [];
  const events = useAll<CalEvent>('events') || [];
  const routine = useAll<RoutineBlock>('routine') || [];
  const [view, setView] = useState<View>('dia');
  const [date, setDate] = useState(today());
  const [cat, setCat] = useState('');
  const [showRoutine, setShowRoutine] = useState(true);
  const [showDone, setShowDone] = useState(false);
  const [pick, setPick] = useState(false);
  const taskEd = useEditor<Task>();
  const eventEd = useEditor<CalEvent>();

  const ft = useMemo(() => (cat ? tasks.filter((t) => t.category === cat) : tasks), [tasks, cat]);
  const fe = useMemo(() => (cat ? events.filter((t) => t.category === cat) : events), [events, cat]);
  const data = { tasks: ft, events: fe, routine };
  const t = today();

  const move = (n: number) => {
    if (view === 'dia') setDate(addD(date, n));
    else if (view === 'semana') setDate(addD(date, 7 * n));
    else if (view === 'mes') setDate(addM(date, n));
    else setDate(addM(date, 12 * n));
  };
  const title = view === 'dia' ? (date === t ? 'Hoje' : fmtLong(date)) : view === 'semana' ? `${fmt(weekRange(date).start)} – ${fmt(weekRange(date).end)}` : view === 'mes' ? fmt(date, "MMMM 'de' yyyy") : date.slice(0, 4);
  const dayItems = itemsForDay(date, data, { routine: showRoutine, done: showDone });
  const overdue = overdueTasks(ft);
  const inbox = undatedTasks(ft);

  return (
    <div className="page">
      <PageHead title="Agenda" main actions={<button className="icon-btn accent" aria-label="Adicionar" onClick={() => setPick(true)}><Plus size={22} /></button>} />
      <div className="stack">
        <Seg block value={view} onChange={setView} options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }, { id: 'mes', label: 'Mês' }, { id: 'ano', label: 'Ano' }]} />
        <div className="row-between">
          <button className="icon-btn solid" aria-label="Anterior" onClick={() => move(-1)}><ChevronLeft size={20} /></button>
          <div className="center"><div className="strong cap">{title}</div>{date !== t && <button className="btn btn-ghost btn-sm" onClick={() => setDate(t)}>Voltar para hoje</button>}</div>
          <button className="icon-btn solid" aria-label="Próximo" onClick={() => move(1)}><ChevronRight size={20} /></button>
        </div>
        <Chips value={cat} onChange={(x: string) => setCat(x === cat ? '' : x)} options={CATEGORIES.map((c) => ({ id: c, label: c }))} />
      </div>

      {view === 'semana' && <WeekView date={date} data={data} showRoutine={showRoutine} onDay={(d) => { setDate(d); setView('dia'); }} />}
      {view === 'mes' && <MonthView date={date} data={data} onDay={setDate} />}
      {view === 'ano' && <YearView year={Number(date.slice(0, 4))} data={data} onMonth={(m) => { setDate(m + '-01'); setView('mes'); }} />}

      {(view === 'dia' || view === 'mes') && (
        <Section title={view === 'mes' ? fmtLong(date) : 'Programação'} action={<div className="row small" style={{ gap: 8 }}><span className="muted">Rotina</span><Switch checked={showRoutine} onChange={setShowRoutine} label="Mostrar rotina" /></div>}>
          {dayItems.length ? (
            <div className="group">{dayItems.map((it) => <AgendaRow key={it.kind + it.id} it={it} onTask={taskEd.edit} onEvent={eventEd.edit} />)}</div>
          ) : (
            <div className="card"><Empty title="Dia livre" text="Nenhuma tarefa ou compromisso nesta data." action={<button className="btn btn-sm" onClick={() => setPick(true)}>Adicionar</button>} /></div>
          )}
          <div className="row mt small" style={{ gap: 8 }}><span className="muted">Mostrar concluídas</span><Switch checked={showDone} onChange={setShowDone} label="Mostrar concluídas" /></div>
        </Section>
      )}

      {view === 'dia' && date === t && overdue.length > 0 && (
        <Section title={<span className="neg">Atrasadas ({overdue.length})</span>}>
          <div className="group">{overdue.map((k) => <AgendaRow key={k.id} it={{ kind: 'task', id: k.id, title: k.title, task: k, late: true }} onTask={taskEd.edit} onEvent={eventEd.edit} />)}</div>
        </Section>
      )}
      {view === 'dia' && inbox.length > 0 && (
        <Section title="Sem data">
          <div className="group">{inbox.map((k) => <AgendaRow key={k.id} it={{ kind: 'task', id: k.id, title: k.title, task: k, late: false }} onTask={taskEd.edit} onEvent={eventEd.edit} />)}</div>
        </Section>
      )}
      <Section>
        <button className="btn btn-block" onClick={() => nav('/rotina')}><Clock size={18} />Editar rotina semanal</button>
      </Section>

      <Sheet open={pick} onClose={() => setPick(false)} title="Adicionar">
        <div className="grid-2">
          <button className="btn" style={{ height: 64 }} onClick={() => { setPick(false); taskEd.create(); }}>Tarefa</button>
          <button className="btn" style={{ height: 64 }} onClick={() => { setPick(false); eventEd.create(); }}>Compromisso</button>
        </div>
      </Sheet>
      <TaskSheet open={taskEd.open} onClose={taskEd.close} task={taskEd.rec} defaults={{ due: date, category: cat || undefined }} />
      <EventSheet open={eventEd.open} onClose={eventEd.close} event={eventEd.rec} defaults={{ date, category: cat || undefined }} />
    </div>
  );
}

function WeekView({ date, data, onDay, showRoutine }: { date: string; data: any; onDay: (d: string) => void; showRoutine: boolean }) {
  const { start, end } = weekRange(date);
  const t = today();
  return (
    <div className="week-grid section">
      {daysInRange(start, end).map((d) => {
        const items = itemsForDay(d, data, { routine: showRoutine });
        return (
          <div key={d} className={`week-col ${d === t ? 'today' : ''}`} onClick={() => onDay(d)} role="button" tabIndex={0}>
            <div className="h"><b>{parse(d).getDate()}</b>{weekdayShort[parse(d).getDay()]}</div>
            {items.slice(0, 6).map((it) => <div key={it.kind + it.id} className={`pill ${it.kind}`}>{it.time ? it.time + ' ' : ''}{it.title}</div>)}
            {items.length > 6 && <div className="muted">+{items.length - 6}</div>}
          </div>
        );
      })}
    </div>
  );
}

function MonthView({ date, data, onDay }: { date: string; data: any; onDay: (d: string) => void }) {
  const first = iso(startOfWeek(startOfMonth(parse(date)), { weekStartsOn: 1 }));
  const month = date.slice(0, 7);
  const t = today();
  const days = daysInRange(first, addD(first, 41));
  return (
    <div className="card section" style={{ padding: 8 }}>
      <div className="cal-month">
        {['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d) => <div key={d} className="dow">{d}</div>)}
        {days.map((d) => {
          const items = itemsForDay(d, data);
          const tasksN = items.filter((i) => i.kind === 'task');
          return (
            <button key={d} className={`cal-day ${d.slice(0, 7) !== month ? 'out' : ''} ${d === t ? 'today' : ''} ${d === date ? 'sel' : ''}`} onClick={() => onDay(d)} aria-label={`${fmtLong(d)}: ${items.length} itens`}>
              <b>{parse(d).getDate()}</b>
              <span className="cal-dots">
                {items.some((i) => i.kind === 'event') && <i className="ev" />}
                {tasksN.length > 0 && <i className={tasksN.some((i) => i.kind === 'task' && i.late) ? 'late' : ''} />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="legend" style={{ padding: '8px 6px 2px' }}><span><i style={{ background: 'var(--ink-2)', borderRadius: 9 }} />Compromisso</span><span><i style={{ background: 'var(--accent)', borderRadius: 9 }} />Tarefa</span><span><i style={{ background: 'var(--neg)', borderRadius: 9 }} />Atrasada</span></div>
    </div>
  );
}

function YearView({ year, data, onMonth }: { year: number; data: any; onMonth: (m: string) => void }) {
  const t = today();
  return (
    <div className="year-grid section">
      {Array.from({ length: 12 }, (_, i) => {
        const m = `${year}-${String(i + 1).padStart(2, '0')}`;
        const { start, end } = monthRange(m);
        const pad = (parse(start).getDay() + 6) % 7;
        return (
          <div key={m} className="mini-month" onClick={() => onMonth(m)} role="button" tabIndex={0}>
            <h4 className="cap">{fmt(m + '-01', 'MMMM')}</h4>
            <div className="g">
              {Array.from({ length: pad }, (_, k) => <span key={'p' + k} />)}
              {daysInRange(start, end).map((d) => <span key={d} className={d === t ? 'today' : itemsForDay(d, data).length ? 'has' : ''}>{parse(d).getDate()}</span>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
