import type { Budget, Habit, HabitLog, Settings, SleepLog, Task, Tx, Account, CreditCard, Bill, BillPayment } from '../types';
import type { Rec } from '../db/db';
import { addD, daysInRange, monthKey, toMin, today } from '../lib/dates';
import { clamp, sum } from '../lib/format';
import { logIndex, rate } from './habits';
import { budgetUsage, monthSummary } from './finance';

export interface IndexPart {
  key: 'habitos' | 'tarefas' | 'estudos' | 'treinos' | 'sono' | 'financas';
  label: string;
  value: number | null; // 0..1; null = fora do cálculo
  detail: string;
  missing?: string;
  weight: number;
}
export interface IndexInput {
  habits: Habit[];
  habitLogs: HabitLog[];
  tasks: Task[];
  studySessions: Rec[];
  workoutSessions: Rec[];
  cardio: Rec[];
  sleep: SleepLog[];
  budgets: Budget[];
  txs: Tx[];
  accounts: Account[];
  cards: CreditCard[];
  bills: Bill[];
  payments: BillPayment[];
  settings?: Partial<Settings> | null;
}

export const sleepMinutes = (s: Pick<SleepLog, 'bed' | 'wake'>) => (toMin(s.wake) - toMin(s.bed) + 1440) % 1440;

/**
 * Índice de Evolução — média ponderada, de 0 a 100, apenas dos componentes que têm
 * meta definida e registros. Janela padrão: últimos 7 dias (incluindo hoje).
 * Nada é estimado: cada componente mostra exatamente de onde veio o número.
 */
export function evolutionIndex(d: IndexInput, end = today(), days = 7) {
  const start = addD(end, -(days - 1));
  const window = daysInRange(start, end);
  const inWin = (date?: string) => !!date && date >= start && date <= end;
  const s = d.settings || {};
  const w = s.indexWeights || {};
  const parts: IndexPart[] = [];

  const h = rate(d.habits.filter((x) => !x.archived), logIndex(d.habitLogs), window);
  parts.push({
    key: 'habitos', label: 'Hábitos', weight: w.habitos ?? 1,
    value: h.ratio,
    detail: h.scheduled ? `${h.done} de ${h.scheduled} check-ins programados` : 'Nenhum hábito ativo',
    missing: h.scheduled ? undefined : 'Crie hábitos para entrar no cálculo',
  });

  const due = d.tasks.filter((t) => inWin(t.due) && (t.due! < end || t.done));
  const doneT = due.filter((t) => t.done).length;
  parts.push({
    key: 'tarefas', label: 'Tarefas', weight: w.tarefas ?? 1,
    value: due.length ? doneT / due.length : null,
    detail: due.length ? `${doneT} de ${due.length} tarefas com prazo no período concluídas` : 'Nenhuma tarefa com prazo no período',
  });

  const studyMin = sum(d.studySessions.filter((x) => inWin(x.date)).map((x) => Number(x.minutes) || 0));
  const studyGoal = (Number(s.studyGoalMinWeek) || 0) * (days / 7);
  parts.push({
    key: 'estudos', label: 'Estudos', weight: w.estudos ?? 1,
    value: studyGoal ? clamp(studyMin / studyGoal) : null,
    detail: studyGoal ? `${Math.round(studyMin)} de ${Math.round(studyGoal)} min de meta` : `${Math.round(studyMin)} min estudados`,
    missing: studyGoal ? undefined : 'Defina a meta semanal de estudo',
  });

  const trainDays = new Set([...d.workoutSessions, ...d.cardio].filter((x) => inWin(x.date)).map((x) => x.date)).size;
  const trainGoal = (Number(s.workoutsPerWeek) || 0) * (days / 7);
  parts.push({
    key: 'treinos', label: 'Treinos', weight: w.treinos ?? 1,
    value: trainGoal ? clamp(trainDays / trainGoal) : null,
    detail: trainGoal ? `${trainDays} de ${Math.round(trainGoal)} dias de treino` : `${trainDays} dias de treino`,
    missing: trainGoal ? undefined : 'Defina quantos treinos por semana',
  });

  const nights = d.sleep.filter((x) => inWin(x.date));
  const target = (Number(s.sleepTargetH) || 0) * 60;
  const sleepScore = nights.length && target ? sum(nights.map((n) => clamp(sleepMinutes(n) / target))) / nights.length : null;
  parts.push({
    key: 'sono', label: 'Sono', weight: w.sono ?? 1,
    value: sleepScore,
    detail: nights.length ? `${nights.length} noites registradas; média ${Math.round(sum(nights.map(sleepMinutes)) / nights.length / 6) / 10} h${target ? ` (meta ${target / 60} h)` : ''}` : 'Nenhuma noite registrada',
    missing: target ? undefined : 'Defina a meta de horas de sono',
  });

  const month = monthKey(end);
  const usage = budgetUsage(d.budgets, monthSummary(month, { txs: d.txs, accounts: d.accounts, cards: d.cards, bills: d.bills, payments: d.payments }, end));
  const within = usage.filter((u) => u.spent <= u.limit).length;
  parts.push({
    key: 'financas', label: 'Finanças', weight: w.financas ?? 1,
    value: usage.length ? within / usage.length : null,
    detail: usage.length ? `${within} de ${usage.length} categorias dentro do orçamento do mês` : 'Sem orçamento definido',
    missing: usage.length ? undefined : 'Crie limites por categoria no orçamento',
  });

  const active = parts.filter((p) => p.value != null && p.weight > 0);
  const totalW = sum(active.map((p) => p.weight));
  const score = active.length ? Math.round((sum(active.map((p) => p.value! * p.weight)) / totalW) * 100) : null;
  return { score, parts, start, end, used: active.length };
}
