import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BookOpen, CalendarDays, ChevronRight, Droplet, Dumbbell, Flame, Moon, Play, Target, Utensils, Wallet } from 'lucide-react';
import { put, useAll } from '../db/db';
import { useLife, type LifeData } from '../lib/useLife';
import { dayStreak, fmtDuration, fmtLong, greeting, today, weekRange } from '../lib/dates';
import { money, money0, num, sum } from '../lib/format';
import { itemsForDay, overdueTasks } from '../lib/agenda';
import { financeAlerts, monthSummary } from '../calc/finance';
import { isScheduled, logIndex, doneOn, streak, perfectDaysStreak } from '../calc/habits';
import { planForDay } from '../calc/workout';
import { sleepMinutes } from '../calc/evolution';
import { coupleDates } from '../lib/couple';
import { phraseOfDay } from '../content/bible';
import { IndexCard } from '../components/IndexCard';
import { HabitCheck } from './Habits';
import { AgendaRow } from './Agenda';
import { goalProgress, isForgotten } from './Goals';
import { Bar, Loading, PageHead, Section, Stat, toast } from '../ui/ui';
import { TaskSheet, EventSheet } from '../components/AgendaForms';
import type { CalEvent, Task } from '../types';

interface Alert { level: 'warn' | 'neg' | 'info'; text: string; to: string }

function buildAlerts(d: LifeData): Alert[] {
  const out: Alert[] = [];
  const t = today();
  const od = overdueTasks(d.tasks, t);
  if (od.length) out.push({ level: 'neg', text: od.length === 1 ? `Tarefa atrasada: ${od[0].title}` : `${od.length} tarefas atrasadas`, to: '/agenda' });
  for (const a of financeAlerts({ ...d, settings: d.settings })) out.push({ ...a, to: '/financeiro' });
  for (const c of coupleDates(d.profile, t)) if (c.days <= 7) out.push({ level: 'info', text: `${c.label} ${c.days === 0 ? 'é hoje' : c.days === 1 ? 'é amanhã' : `em ${c.days} dias`}`, to: '/relacionamento' });
  const forgotten = d.goals.filter(isForgotten);
  if (forgotten.length) out.push({ level: 'warn', text: forgotten.length === 1 ? `A meta "${forgotten[0].title}" está sem atualização há mais de 30 dias` : `${forgotten.length} metas sem atualização há mais de 30 dias`, to: '/metas' });
  const stale = d.assets.filter((a) => !a.lastConfirmed || (Date.parse(t) - Date.parse(a.lastConfirmed)) / 864e5 > 90);
  if (stale.length) out.push({ level: 'info', text: `${stale.length === 1 ? `Confirme os valores de ${stale[0].name}` : `Confirme os valores de ${stale.length} bens`} — dados de patrimônio podem estar desatualizados`, to: '/patrimonio' });
  const lastBackup = Number(localStorage.getItem('gc.lastBackup') || 0);
  const cloud = !!localStorage.getItem('gc.supabaseUrl') || !!import.meta.env.VITE_SUPABASE_URL;
  const hasData = d.tasks.length + d.txs.length + d.habits.length > 5;
  if (hasData && !cloud && Date.now() - lastBackup > 30 * 864e5) out.push({ level: 'warn', text: 'Sem nuvem e sem backup há mais de 30 dias. Seus dados estão só neste aparelho.', to: '/perfil' });
  return out;
}

export default function Home() {
  const d = useLife();
  const nav = useNavigate();
  const [now, setNow] = useState(new Date());
  const [taskEd, setTaskEd] = useState<Task | null>(null);
  const [eventEd, setEventEd] = useState<CalEvent | null>(null);
  const studyItems = useAll('studyItems') || [];
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const idx = useMemo(() => logIndex(d?.habitLogs || []), [d?.habitLogs]);
  if (!d) return <div className="page"><Loading /></div>;

  const t = today();
  const first = d.profile?.name?.split(' ')[0];
  const alerts = buildAlerts(d);
  const items = itemsForDay(t, d, { routine: true, done: true });
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const upcoming = items.filter((i) => i.kind === 'task' ? !i.task.done : !i.time || (i.kind === 'routine' ? toM(i.end) > nowMin : toM(i.end || i.time) >= nowMin - 30)).slice(0, 6);
  const habitsToday = d.habits.filter((h) => !h.archived && isScheduled(h, t));
  const habitsDone = habitsToday.filter((h) => doneOn(idx, h, t)).length;
  const s = monthSummary(t.slice(0, 7), { ...d, savingsGoal: d.settings?.monthlySavingsGoal });
  const hasMoney = d.txs.length > 0 || d.accounts.length > 0;
  const plan = planForDay(d.workoutPlans, d.workoutSessions, t);
  const trainedToday = d.workoutSessions.some((w) => w.date === t && w.status !== 'andamento') || d.cardio.some((c) => c.date === t);
  const live = d.workoutSessions.find((w) => w.status === 'andamento');
  const wk = weekRange(t);
  const weekTrain = new Set([...d.workoutSessions.filter((w) => w.status !== 'andamento'), ...d.cardio].filter((w) => w.date >= wk.start && w.date <= wk.end).map((w) => w.date)).size;
  const kcal = sum(d.meals.filter((m) => m.date === t).map((m) => m.kcal || 0));
  const water = sum(d.water.filter((w) => w.date === t).map((w) => w.ml));
  const waterGoal = d.settings?.waterGoalMl || d.nutritionPlan?.waterMl || 0;
  const studyToday = sum(d.studySessions.filter((x) => x.date === t).map((x) => Number(x.minutes) || 0));
  const studyWeek = sum(d.studySessions.filter((x) => x.date >= wk.start && x.date <= wk.end).map((x) => Number(x.minutes) || 0));
  const studyGoal = d.settings?.studyGoalMinWeek || 0;
  const reviews = d.flashcards.filter((c) => c.due <= t).length + studyItems.filter((i) => i.nextReview && i.nextReview <= t).length;
  const lastSleep = [...d.sleep].sort((a, b) => b.date.localeCompare(a.date))[0];
  const goals = d.goals.filter((g) => g.status === 'ativo').sort((a, b) => (a.targetDate || '9').localeCompare(b.targetDate || '9')).slice(0, 3);
  const bestHabit = d.habits.filter((h) => !h.archived).map((h) => ({ h, n: streak(h, idx, t) })).sort((a, b) => b.n - a.n)[0];
  const streaks = [
    { label: 'Dias perfeitos de hábitos', n: habitsToday.length || d.habits.length ? perfectDaysStreak(d.habits.filter((h) => !h.archived), idx, t) : null },
    { label: bestHabit ? `Maior sequência: ${bestHabit.h.name}` : 'Sequência de hábito', n: bestHabit ? bestHabit.n : null },
    { label: 'Dias seguidos estudando', n: d.studySessions.length ? dayStreak(d.studySessions.map((x) => x.date), t) : null },
    { label: 'Dias seguidos lendo a Bíblia', n: d.bibleReads.length ? dayStreak(d.bibleReads.map((x) => x.date), t) : null },
  ].filter((x) => x.n != null);

  return (
    <div className="page">
      <PageHead main title={`${greeting(now)}${first ? `, ${first}` : ''}`} sub={<span className="cap">{fmtLong(t)} · <span className="tnum">{String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}</span></span>} />
      <p className="phrase">{phraseOfDay()}</p>

      {alerts.length > 0 && (
        <div className="group section">
          {alerts.slice(0, 5).map((a, i) => (
            <button key={i} className="item" onClick={() => nav(a.to)}>
              <span className={`ico ${a.level === 'neg' ? 'ico-neg' : a.level === 'warn' ? 'ico-warn' : 'ico-accent'}`}><AlertTriangle size={15} /></span>
              <span className="grow t small" style={{ minWidth: 0 }}>{a.text}</span>
              <ChevronRight size={18} className="chev" />
            </button>
          ))}
          {alerts.length > 5 && <div className="item static small muted">E mais {alerts.length - 5} alertas.</div>}
        </div>
      )}

      <div className="cols">
        <div className="stack-lg">
          <div className="section"><IndexCard d={d} compact /></div>

          <Section title="Hoje" action={<button className="link" onClick={() => nav('/agenda')}>Agenda</button>}>
            {upcoming.length ? <div className="group">{upcoming.map((it) => <AgendaRow key={it.kind + it.id} it={it} onTask={setTaskEd} onEvent={setEventEd} />)}</div>
              : <button className="card" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', color: 'var(--muted)', font: 'inherit' }} onClick={() => nav('/agenda')}><CalendarDays size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Nada mais para hoje. Planeje na Agenda.</button>}
          </Section>

          <Section title={`Hábitos de hoje${habitsToday.length ? ` · ${habitsDone}/${habitsToday.length}` : ''}`} action={<button className="link" onClick={() => nav('/habitos')}>Todos</button>}>
            {habitsToday.length ? (
              <div className="group">
                {[...habitsToday].sort((a, b) => Number(doneOn(idx, a, t)) - Number(doneOn(idx, b, t))).map((h) => (
                  <div key={h.id} className={`item ${doneOn(idx, h, t) ? 'done' : ''}`}>
                    <span className="grow"><span className="t" style={{ display: 'block' }}>{h.name}</span>{h.time && <span className="s">{h.time}</span>}</span>
                    {streak(h, idx, t) > 1 && <span className="small muted row" style={{ gap: 2 }}><Flame size={14} color="var(--accent)" />{streak(h, idx, t)}</span>}
                    <HabitCheck h={h} idx={idx} date={t} />
                  </div>
                ))}
              </div>
            ) : <button className="card" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', color: 'var(--muted)', font: 'inherit' }} onClick={() => nav('/habitos')}>Crie seus hábitos para o check-in diário.</button>}
          </Section>

          {goals.length > 0 && (
            <Section title="Metas em andamento" action={<button className="link" onClick={() => nav('/metas')}>Todas</button>}>
              <div className="group">{goals.map((g) => <button key={g.id} className="item" onClick={() => nav('/metas')}><span className="ico"><Target size={15} /></span><span className="grow" style={{ minWidth: 0 }}><span className="t" style={{ display: 'block' }}>{g.title}</span><Bar value={goalProgress(g)} /></span><span className="v">{Math.round(goalProgress(g) * 100)}%</span></button>)}</div>
            </Section>
          )}
        </div>

        <div className="stack-lg">
          <Section title="Dinheiro do mês" action={<button className="link" onClick={() => nav('/financeiro')}>Financeiro</button>}>
            {hasMoney ? (
              <button className="card money-card" onClick={() => nav('/financeiro')}>
                <span className="small" style={{ opacity: .8 }}>Pode gastar com segurança</span>
                <span className="tnum" style={{ fontSize: 30, fontWeight: 650, letterSpacing: '-0.02em' }}>{money(s.canSpend)}</span>
                <span className="grid-3" style={{ width: '100%' }}>
                  <Stat k="Recebido" n={money0(s.received)} />
                  <Stat k="Gasto" n={money0(s.spent)} />
                  <Stat k="Comprometido" n={money0(s.committed)} />
                </span>
              </button>
            ) : <button className="card" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', color: 'var(--muted)', font: 'inherit' }} onClick={() => nav('/financeiro')}><Wallet size={16} style={{ verticalAlign: -3, marginRight: 6 }} />Cadastre suas contas e lançamentos para ver o resumo do mês.</button>}
          </Section>

          <div className="grid-2 section">
            <button className="card mini" onClick={() => nav('/treinos')}>
              <span className="row-between"><span className="small muted">Treino</span><Dumbbell size={16} /></span>
              {live ? <><span className="strong">{live.planName}</span><span className="xs accent-ink">em andamento</span></>
                : trainedToday ? <><span className="strong">Feito hoje</span><span className="xs muted">{weekTrain}{d.settings?.workoutsPerWeek ? `/${d.settings.workoutsPerWeek}` : ''} na semana</span></>
                : plan ? <><span className="strong">{plan.plan.name}</span><span className="xs muted">{plan.plan.focus || plan.why}</span></>
                : <><span className="strong">{d.workoutPlans.length ? 'Descanso' : '—'}</span><span className="xs muted">{d.workoutPlans.length ? `${weekTrain} treinos na semana` : 'crie suas fichas'}</span></>}
            </button>
            <button className="card mini" onClick={() => nav('/saude')}>
              <span className="row-between"><span className="small muted">Alimentação</span><Utensils size={16} /></span>
              <span className="strong tnum">{num(kcal)}{d.nutritionPlan?.kcal ? <span className="muted small"> / {num(d.nutritionPlan.kcal)}</span> : ''} kcal</span>
              {d.nutritionPlan?.kcal ? <Bar value={kcal / d.nutritionPlan.kcal} /> : <span className="xs muted">defina metas na calculadora</span>}
            </button>
            <div className="card mini">
              <span className="row-between"><span className="small muted">Água</span><Droplet size={16} color="var(--c2)" /></span>
              <span className="strong tnum">{num(water)}{waterGoal ? <span className="muted small"> / {num(waterGoal)}</span> : ''} ml</span>
              <button className="btn btn-sm" onClick={async () => { await put('water', { date: t, ml: 250 }); toast('+250 ml'); }}>+250 ml</button>
            </div>
            <button className="card mini" onClick={() => nav('/estudos')}>
              <span className="row-between"><span className="small muted">Estudos</span><BookOpen size={16} /></span>
              <span className="strong">{fmtDuration(studyToday)} hoje</span>
              {studyGoal ? <Bar value={studyWeek / studyGoal} /> : null}
              <span className="xs muted">{fmtDuration(studyWeek)} na semana{reviews ? ` · ${reviews} revisões` : ''}</span>
            </button>
            <button className="card mini" onClick={() => nav('/sono')}>
              <span className="row-between"><span className="small muted">Sono</span><Moon size={16} /></span>
              {lastSleep ? <><span className="strong">{fmtDuration(sleepMinutes(lastSleep))}</span><span className="xs muted">{lastSleep.date === t ? 'esta noite' : 'último registro'} · {lastSleep.bed}–{lastSleep.wake}</span></> : <><span className="strong">—</span><span className="xs muted">registre sua noite</span></>}
            </button>
            {plan && !trainedToday && !live ? (
              <button className="card mini" onClick={() => nav('/treinos')}>
                <span className="row-between"><span className="small muted">Começar</span><Play size={16} color="var(--accent)" /></span>
                <span className="strong">{plan.plan.name}</span>
                <span className="xs muted">abre a ficha de hoje</span>
              </button>
            ) : (
              <button className="card mini" onClick={() => nav('/espiritual')}>
                <span className="row-between"><span className="small muted">Espiritual</span><BookOpen size={16} /></span>
                <span className="strong">Leitura do dia</span>
                <span className="xs muted">Crescendo com Cristo</span>
              </button>
            )}
          </div>

          {streaks.length > 0 && (
            <Section title="Disciplina">
              <div className="group">{streaks.map((x, i) => <div key={i} className="item static"><span className="ico ico-accent"><Flame size={15} /></span><span className="grow t small">{x.label}</span><span className="v tnum">{x.n} {x.n === 1 ? 'dia' : 'dias'}</span></div>)}</div>
            </Section>
          )}
        </div>
      </div>
      <TaskSheet open={!!taskEd} onClose={() => setTaskEd(null)} task={taskEd} />
      <EventSheet open={!!eventEd} onClose={() => setEventEd(null)} event={eventEd} />
    </div>
  );
}

const toM = (s?: string) => (s ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)) : 0);
