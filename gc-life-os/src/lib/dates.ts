import { addDays, addMonths, addWeeks, addYears, differenceInCalendarDays, format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isValid } from 'date-fns';
import { ptBR } from 'date-fns/locale';

/** Datas do app são strings locais 'yyyy-MM-dd' (sem fuso), horas 'HH:mm'. */
export const iso = (d: Date) => format(d, 'yyyy-MM-dd');
export const today = () => iso(new Date());
export const monthKey = (d: Date | string = new Date()) => (typeof d === 'string' ? d.slice(0, 7) : format(d, 'yyyy-MM'));
export const parse = (s: string) => parseISO(s.length === 7 ? s + '-01' : s);
export const valid = (s?: string | null) => !!s && isValid(parse(s));
export const fmt = (s: string | Date, pattern = "d 'de' MMM") => format(typeof s === 'string' ? parse(s) : s, pattern, { locale: ptBR });
export const fmtLong = (s: string | Date) => fmt(s, "EEEE, d 'de' MMMM");
export const fmtShort = (s: string | Date) => fmt(s, 'dd/MM');
export const fmtFull = (s: string | Date) => fmt(s, 'dd/MM/yyyy');
export const fmtMonth = (k: string) => fmt(k + '-01', "MMMM 'de' yyyy");
export const fmtMonthShort = (k: string) => fmt(k + '-01', 'MMM/yy');
export const weekdayShort = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const weekdayLong = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const addD = (s: string, n: number) => iso(addDays(parse(s), n));
export const addM = (s: string, n: number) => iso(addMonths(parse(s), n));
export const daysBetween = (a: string, b: string) => differenceInCalendarDays(parse(b), parse(a));
export const dow = (s: string) => parse(s).getDay();
export const weekRange = (s: string) => {
  const d = parse(s);
  return { start: iso(startOfWeek(d, { weekStartsOn: 1 })), end: iso(endOfWeek(d, { weekStartsOn: 1 })) };
};
export const monthRange = (k: string) => {
  const d = parse(k);
  return { start: iso(startOfMonth(d)), end: iso(endOfMonth(d)) };
};
export const daysInRange = (start: string, end: string) => {
  const out: string[] = [];
  for (let d = start; d <= end; d = addD(d, 1)) out.push(d);
  return out;
};
export const lastNDays = (n: number, end = today()) => daysInRange(addD(end, -(n - 1)), end);
export const monthsBack = (n: number, from = monthKey()) => {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(addMonths(parse(from), -i)));
  return out;
};
export const monthsAhead = (n: number, from = monthKey()) => Array.from({ length: n }, (_, i) => monthKey(addMonths(parse(from), i)));
export const nowTime = () => format(new Date(), 'HH:mm');
export const toMin = (t?: string) => {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
};
export const fromMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
export const fmtDuration = (min: number) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? `${h}h${m ? String(m).padStart(2, '0') : ''}` : `${m} min`;
};

/** Idade em anos completos na data de referência. */
export function ageOn(birth: string, ref = today()) {
  const b = parse(birth), r = parse(ref);
  let a = r.getFullYear() - b.getFullYear();
  if (r.getMonth() < b.getMonth() || (r.getMonth() === b.getMonth() && r.getDate() < b.getDate())) a--;
  return a;
}

/** Próxima ocorrência de um aniversário anual 'MM-dd' a partir de hoje (inclusive). */
export function nextAnnual(mmdd: string, from = today()) {
  const y = parse(from).getFullYear();
  let d = `${y}-${mmdd}`;
  if (d < from) d = `${y + 1}-${mmdd}`;
  return d;
}
/** Próxima ocorrência de um dia fixo do mês (ex.: dia 2), ajustando meses curtos. */
export function nextMonthly(day: number, from = today()) {
  const f = parse(from);
  for (let i = 0; i < 3; i++) {
    const m = addMonths(new Date(f.getFullYear(), f.getMonth(), 1), i);
    const last = endOfMonth(m).getDate();
    const d = iso(new Date(m.getFullYear(), m.getMonth(), Math.min(day, last)));
    if (d >= from) return d;
  }
  return from;
}
/** Diferença em anos, meses e dias entre duas datas. */
export function ymd(from: string, to = today()) {
  let a = parse(from);
  const b = parse(to);
  let years = 0, months = 0;
  while (addYears(a, 1) <= b) { a = addYears(a, 1); years++; }
  while (addMonths(a, 1) <= b) { a = addMonths(a, 1); months++; }
  const days = differenceInCalendarDays(b, a);
  return { years, months, days, totalDays: differenceInCalendarDays(b, parse(from)) };
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

// ---------- Recorrência ----------
export interface Recurrence {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval?: number;
  weekdays?: number[]; // 0=dom … 6=sáb (para semanal)
  until?: string;
}
export const recurrenceLabel = (r?: Recurrence | null) => {
  if (!r) return 'Não se repete';
  const n = r.interval && r.interval > 1 ? r.interval : 1;
  if (r.freq === 'daily') return n > 1 ? `A cada ${n} dias` : 'Todos os dias';
  if (r.freq === 'weekly') {
    const days = r.weekdays?.length ? ' (' + r.weekdays.slice().sort().map((d) => weekdayShort[d]).join(', ') + ')' : '';
    return (n > 1 ? `A cada ${n} semanas` : 'Toda semana') + days;
  }
  if (r.freq === 'monthly') return n > 1 ? `A cada ${n} meses` : 'Todo mês';
  return 'Todo ano';
};
/** A data `d` é uma ocorrência da regra iniciada em `start`? */
export function occursOn(start: string, r: Recurrence | null | undefined, d: string): boolean {
  if (d < start) return false;
  if (!r) return d === start;
  if (r.until && d > r.until) return false;
  const n = Math.max(1, r.interval || 1);
  const diff = daysBetween(start, d);
  switch (r.freq) {
    case 'daily':
      return diff % n === 0;
    case 'weekly': {
      const wd = r.weekdays?.length ? r.weekdays : [dow(start)];
      if (!wd.includes(dow(d))) return false;
      const weeks = Math.floor(daysBetween(weekRange(start).start, weekRange(d).start) / 7);
      return weeks % n === 0;
    }
    case 'monthly': {
      const s = parse(start), t = parse(d);
      const months = (t.getFullYear() - s.getFullYear()) * 12 + t.getMonth() - s.getMonth();
      if (months % n !== 0) return false;
      const last = endOfMonth(t).getDate();
      return t.getDate() === Math.min(s.getDate(), last);
    }
    case 'yearly':
      return start.slice(5) === d.slice(5);
  }
}
/** Próxima data após `after` que satisfaz a regra. */
export function nextOccurrence(start: string, r: Recurrence, after: string): string | null {
  let d = addD(after, 1);
  const limit = r.freq === 'yearly' ? 800 : 400;
  for (let i = 0; i < limit; i++, d = addD(d, 1)) if (occursOn(start, r, d)) return d;
  return null;
}
export { addWeeks };

/** Aceita "02-03" (mês-dia) ou "03/02" (dia/mês) e devolve "MM-dd". */
export function normMMDD(s?: string | null): string | null {
  if (!s) return null;
  const t = s.trim();
  let m = t.match(/^(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (m) return `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

/** Dias seguidos (até hoje, ou até ontem se hoje ainda não tem registro) presentes no conjunto. */
export function dayStreak(dates: Iterable<string>, ref = today()) {
  const set = new Set(dates);
  let n = 0;
  for (let d = set.has(ref) ? ref : addD(ref, -1); set.has(d); d = addD(d, -1)) n++;
  return n;
}
