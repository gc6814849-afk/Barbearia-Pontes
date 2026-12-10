import { useState } from 'react';
import { Moon } from 'lucide-react';
import { useAll, useDoc } from '../db/db';
import type { Settings, SleepLog } from '../types';
import { sleepMinutes } from '../calc/evolution';
import { fmtDuration, fmtFull, fmtShort, fromMin, lastNDays, toMin, today, dow } from '../lib/dates';
import { avg, num } from '../lib/format';
import { Empty, Item, PageHead, RecordSheet, Section, Seg, Stat, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries, LineSeries } from '../ui/charts';

/** Horário de dormir em minutos "contínuos" (00:30 vira 24:30) para médias fazerem sentido. */
const bedMin = (t: string) => { const m = toMin(t); return m < 12 * 60 ? m + 1440 : m; };
const clock = (m: number) => fromMin(Math.round(((m % 1440) + 1440) % 1440));
const sd = (xs: number[]) => { const m = avg(xs); return Math.sqrt(avg(xs.map((x) => (x - m) ** 2))); };
const LABELS = ['', 'Muito ruim', 'Ruim', 'Regular', 'Boa', 'Ótima'];

export function sleepPatterns(logs: SleepLog[], targetH?: number) {
  const out: string[] = [];
  if (logs.length < 7) return out;
  const long = logs.filter((l) => sleepMinutes(l) >= (targetH || 7) * 60);
  const short = logs.filter((l) => sleepMinutes(l) < (targetH || 7) * 60);
  const withEnergy = (xs: SleepLog[]) => xs.filter((x) => x.energy);
  if (withEnergy(long).length >= 3 && withEnergy(short).length >= 3) {
    const a = avg(withEnergy(long).map((x) => x.energy!)), b = avg(withEnergy(short).map((x) => x.energy!));
    out.push(`Energia média de ${num(a, 1)} nas noites com ${targetH || 7} h ou mais, contra ${num(b, 1)} nas mais curtas (escala de 1 a 5).`);
  }
  const wkend = logs.filter((l) => [0, 6].includes(dow(l.date))), wk = logs.filter((l) => ![0, 6].includes(dow(l.date)));
  if (wkend.length >= 3 && wk.length >= 3) {
    const diff = avg(wkend.map((l) => bedMin(l.bed))) - avg(wk.map((l) => bedMin(l.bed)));
    if (Math.abs(diff) >= 20) out.push(`Nos fins de semana você dorme em média ${fmtDuration(Math.round(Math.abs(diff)))} ${diff > 0 ? 'mais tarde' : 'mais cedo'} que nos dias úteis.`);
  }
  const q = logs.filter((l) => l.quality);
  if (q.length >= 6) {
    const late = q.filter((l) => bedMin(l.bed) >= 24 * 60), early = q.filter((l) => bedMin(l.bed) < 24 * 60);
    if (late.length >= 3 && early.length >= 3) out.push(`Qualidade média de ${num(avg(early.map((l) => l.quality)), 1)} quando deita antes da meia-noite e ${num(avg(late.map((l) => l.quality)), 1)} depois.`);
  }
  const spread = sd(logs.map((l) => bedMin(l.bed)));
  out.push(spread <= 30 ? `Horário de dormir consistente: varia cerca de ${Math.round(spread)} min.` : `O horário de dormir varia cerca de ${fmtDuration(Math.round(spread))} entre as noites. Regularidade costuma melhorar o descanso.`);
  return out;
}

export default function Sleep() {
  const logs = (useAll('sleep', (a, b) => b.date.localeCompare(a.date)) || []) as SleepLog[];
  const settings = useDoc<Settings>('settings');
  const target = settings?.sleepTargetH;
  const ed = useEditor();
  const [range, setRange] = useState<'7' | '30'>('7');
  const n = Number(range);
  const days = lastNDays(n);
  const win = logs.filter((l) => l.date >= days[0]);
  const durs = win.map(sleepMinutes);
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const chart = days.map((d) => { const l = byDate.get(d); return { dia: n === 7 ? fmtShort(d) : d.slice(8), horas: l ? Math.round((sleepMinutes(l) / 60) * 10) / 10 : null }; });
  const moodChart = days.map((d) => { const l = byDate.get(d); return { dia: n === 7 ? fmtShort(d) : d.slice(8), qualidade: l?.quality ?? null, energia: l?.energy ?? null, humor: l?.mood ?? null }; });
  const last = logs[0];
  const fields: FieldDef[] = [
    { key: 'date', label: 'Dia em que acordou', type: 'date', required: true },
    { key: 'bed', label: 'Dormiu às', type: 'time', required: true },
    { key: 'wake', label: 'Acordou às', type: 'time', required: true },
    { key: 'quality', label: 'Qualidade do sono', type: 'rating' },
    { key: 'disposition', label: 'Disposição ao acordar', type: 'rating' },
    { key: 'mood', label: 'Humor', type: 'rating' },
    { key: 'energy', label: 'Energia ao longo do dia', type: 'rating' },
    { key: 'notes', label: 'Observações', type: 'textarea', placeholder: 'Acordou à noite? Café tarde? Celular na cama?' },
  ];
  const patterns = sleepPatterns(logs.slice(0, 60), target);
  const loggedToday = logs.some((l) => l.date === today());
  return (
    <div className="page">
      <PageHead title="Sono" back />
      {!loggedToday && (
        <button className="card section row" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', gap: 12, borderColor: 'var(--accent)' }} onClick={ed.create}>
          <Moon size={22} color="var(--accent)" />
          <span className="grow"><span className="strong" style={{ display: 'block' }}>Como foi sua noite?</span><span className="small muted">Registre o horário e a qualidade do sono de hoje.</span></span>
        </button>
      )}
      <div className="grid-3 section">
        <div className="card card-tight"><Stat k={`Média (${n} dias)`} n={durs.length ? fmtDuration(Math.round(avg(durs))) : '—'} d={target ? `meta ${target} h` : 'defina a meta em Perfil'} /></div>
        <div className="card card-tight"><Stat k="Qualidade média" n={win.some((l) => l.quality) ? num(avg(win.filter((l) => l.quality).map((l) => l.quality)), 1) : '—'} d="de 5" /></div>
        <div className="card card-tight"><Stat k="Horário médio" n={win.length ? clock(avg(win.map((l) => bedMin(l.bed)))) : '—'} d={win.length ? `acorda ${clock(avg(win.map((l) => toMin(l.wake))))}` : undefined} /></div>
      </div>
      <div className="row-between section"><Seg value={range} onChange={setRange} options={[{ id: '7', label: 'Semana' }, { id: '30', label: 'Mês' }]} /><button className="btn btn-sm btn-primary" onClick={ed.create}>Registrar</button></div>
      {logs.length ? (
        <>
          <Section title="Horas dormidas"><div className="card"><BarSeries data={chart} x="dia" series={[{ key: 'horas', name: 'Horas' }]} fmt={(v) => `${num(v, 1)} h`} refY={target || undefined} refLabel={target ? 'meta' : undefined} height={190} /></div></Section>
          {win.some((l) => l.quality || l.energy || l.mood) && <Section title="Qualidade, energia e humor"><div className="card"><LineSeries data={moodChart} x="dia" series={[{ key: 'qualidade', name: 'Qualidade' }, { key: 'energia', name: 'Energia' }, { key: 'humor', name: 'Humor' }]} domain={[1, 5]} height={190} /></div></Section>}
          {patterns.length > 0 && <Section title="Padrões"><div className="card stack-sm">{patterns.map((p, i) => <p key={i} className="small" style={{ margin: 0 }}>{p}</p>)}<p className="xs muted">Calculado com os seus últimos {Math.min(60, logs.length)} registros.</p></div></Section>}
          {logs.length < 7 && <p className="small muted mt">Com 7 noites registradas, o app mostra padrões do seu sono.</p>}
          <Section title="Histórico">
            <div className="group">{logs.slice(0, 60).map((l) => <Item key={l.id} icon={<Moon size={16} />} title={fmtDuration(sleepMinutes(l))} sub={`${fmtFull(l.date)} · ${l.bed}–${l.wake}${l.quality ? ' · ' + LABELS[l.quality] : ''}`} value={l.energy ? `energia ${l.energy}` : ''} onClick={() => ed.edit(l)} chevron />)}</div>
          </Section>
        </>
      ) : <div className="card section"><Empty title="Nenhuma noite registrada" text="Registre ao acordar: horário de dormir, de acordar e como se sentiu." /></div>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="sleep" title={ed.rec ? 'Editar noite' : 'Registrar noite'} fields={fields} initial={ed.rec}
        defaults={{ date: today(), bed: last?.bed || '', wake: last?.wake || '' }} what="este registro"
        extra={(v) => (v.bed && v.wake ? <div className="card-flat small">Duração: <b>{fmtDuration(sleepMinutes(v as any))}</b>{target ? ` · meta ${target} h` : ''}</div> : null)} />
    </div>
  );
}
