import type { Rec } from '../db/db';
import { dow } from '../lib/dates';

export interface WSet { kg?: number | null; reps?: number | null; done?: boolean }
export interface WExercise { exId: string; name: string; sets: WSet[]; rest?: number; notes?: string; target?: string }

/** 1RM estimado (fórmula de Epley). Só faz sentido para até ~12 repetições. */
export const e1rm = (kg: number, reps: number) => (reps <= 1 ? kg : kg * (1 + reps / 30));

export const doneSets = (ex: WExercise) => (ex.sets || []).filter((s) => s.done && (Number(s.reps) || 0) > 0);
export const sessionVolume = (s: Rec) => (s.exercises || []).reduce((t: number, ex: WExercise) => t + doneSets(ex).reduce((a, x) => a + (Number(x.kg) || 0) * (Number(x.reps) || 0), 0), 0);
export const sessionSets = (s: Rec) => (s.exercises || []).reduce((t: number, ex: WExercise) => t + doneSets(ex).length, 0);
export const finished = (sessions: Rec[]) => sessions.filter((s) => s.status !== 'andamento');

/** Histórico de um exercício: uma linha por sessão, com a melhor série. */
export function exerciseHistory(sessions: Rec[], exId: string) {
  const rows: { date: string; topKg: number; topReps: number; best1rm: number; volume: number; sets: number }[] = [];
  for (const s of finished(sessions).sort((a, b) => a.date.localeCompare(b.date))) {
    for (const ex of (s.exercises || []) as WExercise[]) {
      if (ex.exId !== exId) continue;
      const ds = doneSets(ex);
      if (!ds.length) continue;
      let topKg = 0, topReps = 0, best = 0, vol = 0;
      for (const x of ds) {
        const kg = Number(x.kg) || 0, r = Number(x.reps) || 0;
        vol += kg * r;
        if (kg > topKg || (kg === topKg && r > topReps)) { topKg = kg; topReps = r; }
        best = Math.max(best, e1rm(kg, r));
      }
      rows.push({ date: s.date, topKg, topReps, best1rm: Math.round(best * 10) / 10, volume: vol, sets: ds.length });
    }
  }
  return rows;
}

/** Recordes pessoais por exercício (maior carga e maior 1RM estimado). */
export function personalRecords(sessions: Rec[]) {
  const out = new Map<string, { exId: string; name: string; kg: number; reps: number; date: string; best1rm: number; best1rmDate: string }>();
  for (const s of finished(sessions)) {
    for (const ex of (s.exercises || []) as WExercise[]) {
      for (const x of doneSets(ex)) {
        const kg = Number(x.kg) || 0, r = Number(x.reps) || 0;
        if (!kg) continue;
        const cur = out.get(ex.exId);
        const est = e1rm(kg, r);
        if (!cur) { out.set(ex.exId, { exId: ex.exId, name: ex.name, kg, reps: r, date: s.date, best1rm: est, best1rmDate: s.date }); continue; }
        if (kg > cur.kg || (kg === cur.kg && r > cur.reps)) Object.assign(cur, { kg, reps: r, date: s.date });
        if (est > cur.best1rm) Object.assign(cur, { best1rm: est, best1rmDate: s.date });
      }
    }
  }
  return out;
}

/** Recordes batidos por uma sessão em relação a todas as anteriores. */
export function newRecords(session: Rec, previous: Rec[]) {
  const before = personalRecords(previous.filter((s) => s.id !== session.id));
  const out: string[] = [];
  for (const ex of (session.exercises || []) as WExercise[]) {
    const top = doneSets(ex).reduce((m, x) => Math.max(m, Number(x.kg) || 0), 0);
    const prev = before.get(ex.exId);
    if (top > 0 && prev && top > prev.kg) out.push(`${ex.name}: ${top} kg (antes ${prev.kg} kg)`);
  }
  return out;
}

/** Séries feitas na última vez em que o exercício apareceu. */
export function lastSets(sessions: Rec[], exId: string, excludeId?: string): { date: string; sets: WSet[] } | null {
  const list = finished(sessions).filter((s) => s.id !== excludeId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  for (const s of list) {
    const ex = ((s.exercises || []) as WExercise[]).find((e) => e.exId === exId);
    if (ex && doneSets(ex).length) return { date: s.date, sets: doneSets(ex) };
  }
  return null;
}

/** Ficha do dia: a marcada para o dia da semana; senão a próxima da sequência. */
export function planForDay(plans: Rec[], sessions: Rec[], date: string): { plan: Rec; why: string } | null {
  const active = plans.filter((p) => !p.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  if (!active.length) return null;
  const wd = dow(date);
  const byDay = active.find((p) => (p.weekdays || []).includes(wd));
  if (byDay) return { plan: byDay, why: 'marcada para hoje' };
  if (active.some((p) => (p.weekdays || []).length)) return null; // usa agenda fixa e hoje é descanso
  const last = finished(sessions).filter((s) => s.planId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)[0];
  if (!last) return { plan: active[0], why: 'primeira da sequência' };
  const i = active.findIndex((p) => p.id === last.planId);
  return { plan: active[(i + 1) % active.length], why: `depois de ${last.planName}` };
}

export const pace = (minutes: number, km: number) => {
  if (!km || !minutes) return '—';
  const p = minutes / km;
  const m = Math.floor(p), s = Math.round((p - m) * 60);
  return `${s === 60 ? m + 1 : m}:${String(s === 60 ? 0 : s).padStart(2, '0')} /km`;
};

/** Lê um arquivo GPX (exportado do Strava, Garmin, etc.): distância pela fórmula de haversine e tempo. */
export function parseGpx(xml: string) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Arquivo GPX inválido.');
  const pts = [...doc.getElementsByTagName('trkpt')].map((p) => ({ lat: Number(p.getAttribute('lat')), lon: Number(p.getAttribute('lon')), t: p.getElementsByTagName('time')[0]?.textContent || '' }));
  if (pts.length < 2) throw new Error('O GPX não tem pontos de trajeto.');
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += haversine(pts[i - 1], pts[i]);
  const t0 = Date.parse(pts[0].t), t1 = Date.parse(pts[pts.length - 1].t);
  const name = doc.getElementsByTagName('name')[0]?.textContent || '';
  const type = (doc.getElementsByTagName('type')[0]?.textContent || '').toLowerCase();
  return {
    km: Math.round(m / 10) / 100,
    minutes: isFinite(t0) && isFinite(t1) ? Math.round(((t1 - t0) / 60000) * 10) / 10 : null,
    date: isFinite(t0) ? new Date(t0).toISOString().slice(0, 10) : null,
    start: isFinite(t0) ? new Date(t0).toTimeString().slice(0, 5) : null,
    name,
    kind: /run|corr/.test(type + name.toLowerCase()) ? 'corrida' : /walk|camin|hike/.test(type + name.toLowerCase()) ? 'caminhada' : /ride|bike|cycl|pedal/.test(type + name.toLowerCase()) ? 'bike' : 'corrida',
  };
}
function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const CARDIO_KINDS = [
  { id: 'corrida', label: 'Corrida' },
  { id: 'caminhada', label: 'Caminhada' },
  { id: 'bike', label: 'Bicicleta' },
  { id: 'outro', label: 'Outro' },
];
