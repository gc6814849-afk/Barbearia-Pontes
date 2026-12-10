const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const money = (v: number | null | undefined) => brl.format(Number(v) || 0);
export const money0 = (v: number | null | undefined) => brl0.format(Number(v) || 0);
export const signed = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + brl.format(Math.abs(v));
export const num = (v: number | null | undefined, d = 0) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(Number(v) || 0);
export const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Converte "1.234,56" ou "1234.56" em número. */
export function parseNum(s: string | number | null | undefined): number {
  if (typeof s === 'number') return s;
  if (!s) return 0;
  let t = String(s).trim().replace(/[R$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return isFinite(n) ? n : 0;
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const sum = (xs: number[]) => xs.reduce((a, b) => a + (Number(b) || 0), 0);
export const avg = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
export const groupBy = <T,>(xs: T[], key: (x: T) => string) =>
  xs.reduce<Record<string, T[]>>((acc, x) => {
    (acc[key(x)] ||= []).push(x);
    return acc;
  }, {});
export const plural = (n: number, s: string, p?: string) => `${num(n)} ${n === 1 ? s : p || s + 's'}`;
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
