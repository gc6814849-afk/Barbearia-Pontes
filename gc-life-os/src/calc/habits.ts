import type { Habit, HabitLog } from '../types';
import { addD, dow, today } from '../lib/dates';

export const isScheduled = (h: Habit, date: string) => {
  if (h.archived) return false;
  if (h.startDate && date < h.startDate) return false;
  if (!h.startDate && h.createdAt && date < new Date(h.createdAt).toISOString().slice(0, 10)) return false;
  return !h.days?.length || h.days.includes(dow(date));
};
export const targetOf = (h: Habit) => Math.max(1, h.target || 1);

export function logIndex(logs: HabitLog[]) {
  const m = new Map<string, number>();
  for (const l of logs) m.set(l.habitId + '|' + l.date, (m.get(l.habitId + '|' + l.date) || 0) + (l.count || 0));
  return m;
}
export const countOn = (idx: Map<string, number>, h: Habit, date: string) => idx.get(h.id + '|' + date) || 0;
export const doneOn = (idx: Map<string, number>, h: Habit, date: string) => countOn(idx, h, date) >= targetOf(h);

/** Sequência atual: dias programados seguidos cumpridos. Hoje ainda em aberto não quebra a sequência. */
export function streak(h: Habit, idx: Map<string, number>, ref = today()) {
  let d = ref, n = 0;
  if (isScheduled(h, d) && !doneOn(idx, h, d)) d = addD(d, -1);
  for (let i = 0; i < 1000; i++, d = addD(d, -1)) {
    if (!isScheduled(h, d)) {
      if (h.startDate && d < h.startDate) break;
      if (h.createdAt && d < new Date(h.createdAt).toISOString().slice(0, 10)) break;
      continue;
    }
    if (doneOn(idx, h, d)) n++;
    else break;
  }
  return n;
}
export function bestStreak(h: Habit, idx: Map<string, number>, days: string[]) {
  let best = 0, cur = 0;
  for (const d of days) {
    if (!isScheduled(h, d)) continue;
    if (doneOn(idx, h, d)) best = Math.max(best, ++cur);
    else cur = 0;
  }
  return best;
}
/** Taxa de cumprimento num conjunto de dias. */
export function rate(habits: Habit[], idx: Map<string, number>, days: string[]) {
  let scheduled = 0, done = 0;
  for (const d of days) for (const h of habits) if (isScheduled(h, d)) {
    scheduled++;
    if (doneOn(idx, h, d)) done++;
  }
  return { scheduled, done, ratio: scheduled ? done / scheduled : null };
}
/** Dias completos seguidos: todos os hábitos programados do dia cumpridos. */
export function perfectDaysStreak(habits: Habit[], idx: Map<string, number>, ref = today()) {
  const active = habits.filter((h) => !h.archived);
  if (!active.length) return 0;
  const complete = (d: string) => {
    const sched = active.filter((h) => isScheduled(h, d));
    return sched.length > 0 && sched.every((h) => doneOn(idx, h, d));
  };
  const earliest = active.map((h) => h.startDate || new Date(h.createdAt).toISOString().slice(0, 10)).sort()[0];
  let d = ref, n = 0;
  if (!complete(d)) d = addD(d, -1);
  for (let i = 0; i < 1000 && d >= earliest; i++, d = addD(d, -1)) {
    const sched = active.filter((h) => isScheduled(h, d));
    if (!sched.length) continue;
    if (complete(d)) n++;
    else break;
  }
  return n;
}
