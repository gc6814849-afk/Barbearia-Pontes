import { addD, today } from '../lib/dates';

/** Revisão espaçada no estilo SM-2 (SuperMemo 2), usada em flashcards e revisões de conteúdo. */
export interface SrsState {
  ease: number;
  interval: number; // dias
  reps: number;
  lapses: number;
  due: string;
}
export const newSrs = (): SrsState => ({ ease: 2.5, interval: 0, reps: 0, lapses: 0, due: today() });
export type Grade = 'errei' | 'dificil' | 'bom' | 'facil';
const Q: Record<Grade, number> = { errei: 1, dificil: 3, bom: 4, facil: 5 };

export function review(s: SrsState, g: Grade, ref = today()): SrsState {
  const q = Q[g];
  let { ease, interval, reps, lapses } = s;
  if (q < 3) {
    reps = 0;
    lapses += 1;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 6;
    else interval = Math.round(interval * ease);
    if (g === 'facil') interval = Math.round(interval * 1.3);
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  return { ease: Math.round(ease * 100) / 100, interval, reps, lapses, due: addD(ref, interval) };
}
export const nextIntervals = (s: SrsState) => (['errei', 'dificil', 'bom', 'facil'] as Grade[]).map((g) => ({ g, days: review(s, g).interval }));
