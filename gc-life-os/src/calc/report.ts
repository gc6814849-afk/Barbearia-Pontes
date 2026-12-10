import type { LifeData } from '../lib/useLife';
import { daysInRange, monthKey } from '../lib/dates';
import { avg, sum } from '../lib/format';
import { logIndex, rate, doneOn, isScheduled } from './habits';
import { monthSummary } from './finance';
import { sessionSets, sessionVolume, newRecords } from './workout';
import { sleepMinutes, evolutionIndex } from './evolution';
import { projectMoney } from './projectMoney';

/** Relatório de um período, montado apenas com registros existentes. Campos sem dados ficam nulos. */
export function periodReport(d: LifeData, start: string, end: string) {
  const days = daysInRange(start, end);
  const inP = (x?: string | null) => !!x && x >= start && x <= end;
  const idx = logIndex(d.habitLogs);
  const activeHabits = d.habits.filter((h) => !h.archived);

  // Agenda
  const dueTasks = d.tasks.filter((t) => inP(t.due));
  const doneInP = d.tasks.filter((t) => t.done && t.doneAt && inP(new Date(t.doneAt).toISOString().slice(0, 10)));
  const events = d.events.filter((e) => inP(e.date));

  // Hábitos
  const hr = rate(activeHabits, idx, days);
  const perHabit = activeHabits.map((h) => {
    const sch = days.filter((x) => isScheduled(h, x));
    const done = sch.filter((x) => doneOn(idx, h, x)).length;
    return { name: h.name, done, scheduled: sch.length, ratio: sch.length ? done / sch.length : null };
  }).filter((x) => x.scheduled > 0).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0));
  const perfectDays = days.filter((x) => { const sch = activeHabits.filter((h) => isScheduled(h, x)); return sch.length > 0 && sch.every((h) => doneOn(idx, h, x)); }).length;

  // Finanças (soma dos meses cobertos, limitada aos lançamentos do período)
  const txs = d.txs.filter((t) => inP(t.date));
  const months = [...new Set(days.map((x) => monthKey(x)))];
  const finance = txs.length ? (() => {
    const per = months.map((m) => monthSummary(m, { ...d, txs: txs.filter((t) => monthKey(t.date) === m), bills: [], payments: d.payments }));
    const cats = new Map<string, number>();
    per.forEach((p) => p.byCategory.forEach((c) => cats.set(c.category, (cats.get(c.category) || 0) + c.amount)));
    const received = sum(per.map((p) => p.received)), spent = sum(per.map((p) => p.spent)), invested = sum(per.map((p) => p.invested));
    return { received, spent, invested, left: received - spent - invested, byCategory: [...cats.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount) };
  })() : null;

  // Estudos
  const ss = d.studySessions.filter((x) => inP(x.date));
  const bySubj = new Map<string, number>();
  ss.forEach((x) => bySubj.set(x.subjectId || '', (bySubj.get(x.subjectId || '') || 0) + (Number(x.minutes) || 0)));
  const subjName = (id: string) => d.subjects.find((s) => s.id === id)?.name || 'Sem matéria';
  const sims = d.simulados.filter((x) => inP(x.date));

  // Treinos
  const ws = d.workoutSessions.filter((x) => x.status !== 'andamento' && inP(x.date));
  const prs = ws.flatMap((s) => newRecords(s, d.workoutSessions.filter((o) => o.status !== 'andamento' && (o.date < s.date || (o.date === s.date && o.createdAt < s.createdAt)))));
  const cardio = d.cardio.filter((x) => inP(x.date));

  // Saúde e sono
  const weights = d.weights.filter((w) => inP(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  const mealDays = [...new Set(d.meals.filter((m) => inP(m.date)).map((m) => m.date))];
  const kcalAvg = mealDays.length ? avg(mealDays.map((x) => sum(d.meals.filter((m) => m.date === x).map((m) => m.kcal || 0)))) : null;
  const sl = d.sleep.filter((x) => inP(x.date));

  // Espiritual, relacionamento, diário, projetos
  const chapters = d.bibleReads.filter((r) => inP(r.date)).length;
  const sp = d.spiritual.filter((s) => inP(s.date));
  const couple = d.couple.filter((c) => inP(c.date));
  const journal = d.journal.filter((j) => inP(j.date));
  const pe = d.projectEntries.filter((e) => inP(e.date));
  const goalsDone = d.goals.filter((g) => g.status === 'concluido' && inP(g.completedAt));

  const index = evolutionIndex({ ...d, settings: d.settings }, end, Math.max(1, days.length));

  return {
    start, end, days: days.length, index,
    agenda: { due: dueTasks.length, doneOfDue: dueTasks.filter((t) => t.done).length, completed: doneInP.length, events: events.length },
    habits: { ...hr, perHabit, perfectDays },
    finance,
    study: { minutes: sum(ss.map((x) => Number(x.minutes) || 0)), sessions: ss.length, activeDays: new Set(ss.map((x) => x.date)).size, bySubject: [...bySubj.entries()].map(([id, m]) => ({ name: subjName(id), minutes: m })).sort((a, b) => b.minutes - a.minutes), questions: sum(ss.map((x) => Number(x.questions) || 0)), correct: sum(ss.map((x) => Number(x.correct) || 0)), simulados: sims.map((s) => ({ name: s.name, date: s.date, ratio: s.correct / s.total })) },
    training: { sessions: ws.length, days: new Set([...ws, ...cardio].map((x) => x.date)).size, sets: sum(ws.map(sessionSets)), volume: sum(ws.map(sessionVolume)), minutes: sum(ws.map((x) => Number(x.durationMin) || 0)), prs, cardioKm: sum(cardio.map((c) => Number(c.km) || 0)), cardioCount: cardio.length },
    health: { weightFirst: weights[0] || null, weightLast: weights[weights.length - 1] || null, kcalAvg, mealDays: mealDays.length, waterAvg: (() => { const wd = [...new Set(d.water.filter((w) => inP(w.date)).map((w) => w.date))]; return wd.length ? avg(wd.map((x) => sum(d.water.filter((w) => w.date === x).map((w) => w.ml)))) : null; })() },
    sleep: sl.length ? { nights: sl.length, avgMin: avg(sl.map(sleepMinutes)), quality: sl.some((x) => x.quality) ? avg(sl.filter((x) => x.quality).map((x) => x.quality)) : null } : null,
    spiritual: { chapters, prayers: sp.filter((s) => s.kind === 'oracao').length, church: sp.filter((s) => s.kind === 'culto').length, answered: d.spiritual.filter((s) => s.kind === 'pedido' && s.answered && inP(s.answeredAt)).length, reflections: sp.filter((s) => s.kind === 'reflexao' || s.kind === 'devocional').length },
    couple: { moments: couple.filter((c) => c.kind === 'momento').length, dates: couple.filter((c) => c.kind === 'encontro' && c.done).length, attitudes: d.couple.filter((c) => c.kind === 'atitude' && c.done && inP(c.doneAt || c.date)).length },
    journal: { entries: journal.length, wins: journal.filter((j) => j.category === 'conquista').map((j) => j.title || j.body.slice(0, 80)) },
    projects: pe.length ? d.projects.map((p) => ({ name: p.name, ...projectMoney(pe.filter((e) => e.projectId === p.id)) })).filter((x) => x.rec || x.exp || x.inv) : [],
    goalsDone: goalsDone.map((g) => g.title),
  };
}
export type PeriodReport = ReturnType<typeof periodReport>;
