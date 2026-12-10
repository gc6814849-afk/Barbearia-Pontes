import { useMemo, useState } from 'react';
import { Plus, Flame, Minus, Archive } from 'lucide-react';
import { patch, put, useAll } from '../db/db';
import type { Habit, HabitLog } from '../types';
import { AREAS } from '../types';
import { addD, fmtShort, lastNDays, today, weekdayShort, weekRange, daysInRange, fmt } from '../lib/dates';
import { bestStreak, countOn, doneOn, isScheduled, logIndex, perfectDaysStreak, rate, streak, targetOf } from '../calc/habits';
import { Check, Empty, PageHead, RecordSheet, Section, Seg, Stat, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries } from '../ui/charts';
import { pct } from '../lib/format';

const fields: FieldDef[] = [
  { key: 'name', label: 'Hábito', type: 'text', required: true, placeholder: 'Ex.: Orar, Beber água, Treinar' },
  { key: 'area', label: 'Área da vida', type: 'select', options: AREAS.map((a) => ({ id: a.id, label: a.label })) },
  { key: 'days', label: 'Dias (nenhum selecionado = todos os dias)', type: 'chips', multi: true, options: [1, 2, 3, 4, 5, 6, 0].map((d) => ({ id: d as any, label: weekdayShort[d] })) },
  { key: 'target', label: 'Meta por dia (vezes)', type: 'number', hint: 'Use mais de 1 para hábitos contáveis, como copos de água.' },
  { key: 'unit', label: 'Unidade (opcional)', type: 'text', placeholder: 'copos, páginas, minutos…' },
  { key: 'reminder', label: 'Lembrete', type: 'time' },
  { key: 'startDate', label: 'Começa em', type: 'date' },
];

export const SUGGESTED_HABITS = ['Acordar no horário', 'Arrumar a cama', 'Beber água', 'Treinar', 'Estudar', 'Ler', 'Orar', 'Organizar o dinheiro', 'Dormir no horário', 'Tempo de qualidade com a noiva', 'Aprender algo novo'];

export async function setHabitCount(h: Habit, date: string, count: number) {
  await put('habitLogs', { id: `${h.id}:${date}`, habitId: h.id, date, count: Math.max(0, count) });
}

export function HabitCheck({ h, idx, date }: { h: Habit; idx: Map<string, number>; date: string }) {
  const c = countOn(idx, h, date), target = targetOf(h);
  if (target === 1) return <Check lg checked={c >= 1} label={`Marcar ${h.name}`} onChange={(v) => setHabitCount(h, date, v ? 1 : 0)} />;
  return (
    <div className="row" style={{ gap: 4 }} onClick={(e) => e.stopPropagation()}>
      <button className="icon-btn solid" style={{ width: 32, height: 32 }} aria-label="Diminuir" onClick={() => setHabitCount(h, date, c - 1)}><Minus size={16} /></button>
      <span className="tnum strong" style={{ minWidth: 40, textAlign: 'center', color: c >= target ? 'var(--accent-ink)' : undefined }}>{c}/{target}</span>
      <button className="icon-btn accent" style={{ width: 32, height: 32 }} aria-label="Aumentar" onClick={() => setHabitCount(h, date, c + 1)}><Plus size={16} /></button>
    </div>
  );
}

export default function Habits() {
  const habits = useAll<Habit>('habits', (a, b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt)) || [];
  const logs = useAll<HabitLog>('habitLogs') || [];
  const idx = useMemo(() => logIndex(logs), [logs]);
  const ed = useEditor<Habit>();
  const [date, setDate] = useState(today());
  const [tab, setTab] = useState<'hoje' | 'historico'>('hoje');
  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const t = today();
  const week = daysInRange(weekRange(date).start, weekRange(date).end);
  const todays = active.filter((h) => isScheduled(h, date));
  const doneToday = todays.filter((h) => doneOn(idx, h, date)).length;
  const r7 = rate(active, idx, lastNDays(7));
  const r30 = rate(active, idx, lastNDays(30));
  const perfect = perfectDaysStreak(active, idx);

  const weeksChart = Array.from({ length: 8 }, (_, i) => {
    const end = addD(weekRange(t).end, -7 * (7 - i));
    const r = rate(active, idx, daysInRange(addD(end, -6), end > t ? t : end));
    return { semana: fmtShort(addD(end, -6)), cumprimento: r.ratio == null ? 0 : Math.round(r.ratio * 100) };
  });

  return (
    <div className="page">
      <PageHead title="Hábitos" back sub={active.length ? `${doneToday} de ${todays.length} feitos ${date === t ? 'hoje' : 'em ' + fmtShort(date)}` : undefined} actions={<button className="icon-btn accent" aria-label="Novo hábito" onClick={ed.create}><Plus size={22} /></button>} />
      {!active.length ? (
        <div className="card">
          <Empty title="Nenhum hábito ainda" text="Comece com 3 ou 4 hábitos. Toque em uma sugestão para criar." action={
            <div className="chips" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>{SUGGESTED_HABITS.map((s) => <button key={s} className="chip" onClick={() => put('habits', { name: s, days: [], target: s === 'Beber água' ? 8 : 1, unit: s === 'Beber água' ? 'copos' : undefined, startDate: t })}>{s}</button>)}</div>} />
        </div>
      ) : (
        <>
          <div className="grid-3">
            <div className="card card-tight"><Stat k="Dias perfeitos seguidos" n={<span className="row" style={{ gap: 4 }}><Flame size={20} color="var(--accent)" />{perfect}</span>} /></div>
            <div className="card card-tight"><Stat k="Últimos 7 dias" n={r7.ratio == null ? '—' : pct(r7.ratio)} d={`${r7.done}/${r7.scheduled}`} /></div>
            <div className="card card-tight"><Stat k="Últimos 30 dias" n={r30.ratio == null ? '—' : pct(r30.ratio)} d={`${r30.done}/${r30.scheduled}`} /></div>
          </div>
          <div className="section"><Seg block value={tab} onChange={setTab} options={[{ id: 'hoje', label: 'Check-in' }, { id: 'historico', label: 'Histórico' }]} /></div>
          {tab === 'hoje' ? (
            <>
              <div className="day-strip section" style={{ marginTop: 14 }} role="group" aria-label="Dia do check-in">
                {week.map((d) => (
                  <button key={d} className="day-chip" aria-pressed={d === date} aria-label={`${weekdayShort[new Date(d + 'T12:00').getDay()]} ${d.slice(8)}`} onClick={() => d <= t && setDate(d)} disabled={d > t}>
                    <span className="wd">{weekdayShort[new Date(d + 'T12:00').getDay()].slice(0, 3)}</span>
                    <span className="dn">{d.slice(8)}</span>
                  </button>
                ))}
              </div>
              <div className="group mt">
                {todays.map((h) => {
                  const s = streak(h, idx);
                  return (
                    <div key={h.id} className="item has-icon" onClick={() => ed.edit(h)} role="button" tabIndex={0}>
                      <span className="grow" style={{ minWidth: 0 }}>
                        <span className="t" style={{ display: 'block' }}>{h.name}</span>
                        <span className="s row" style={{ gap: 8 }}>
                          <span className="week-dots" aria-hidden>{lastNDays(7, date).map((d) => <i key={d} className={!isScheduled(h, d) ? 'na' : doneOn(idx, h, d) ? 'on' : ''} style={{ width: 10, height: 10, borderRadius: 3 }} />)}</span>
                          {s > 0 && <span className="row accent" style={{ gap: 2 }}><Flame size={13} />{s}</span>}
                          {h.reminder && <span>{h.reminder}</span>}
                        </span>
                      </span>
                      <HabitCheck h={h} idx={idx} date={date} />
                    </div>
                  );
                })}
                {!todays.length && <div className="item static"><span className="muted">Nenhum hábito programado para este dia.</span></div>}
              </div>
            </>
          ) : (
            <>
              <Section title="Cumprimento por semana">
                <div className="card"><BarSeries data={weeksChart} x="semana" series={[{ key: 'cumprimento', name: 'Cumprimento' }]} fmt={(v) => v + '%'} height={180} /></div>
              </Section>
              <Section title="Por hábito (últimas 17 semanas)">
                <div className="stack">
                  {active.map((h) => {
                    const days = lastNDays(119);
                    const r = rate([h], idx, lastNDays(30));
                    return (
                      <div key={h.id} className="card stack-sm">
                        <div className="row-between"><span className="strong">{h.name}</span><span className="small muted">30 dias: {r.ratio == null ? '—' : pct(r.ratio)} · melhor sequência {bestStreak(h, idx, days)}</span></div>
                        <div className="heat" aria-label={`Histórico de ${h.name}`}>
                          {days.map((d) => {
                            const c = countOn(idx, h, d), tg = targetOf(h);
                            const lv = !isScheduled(h, d) ? '' : c >= tg ? 'l3' : c > 0 ? (c / tg >= 0.5 ? 'l2' : 'l1') : '';
                            return <i key={d} className={lv} title={`${fmt(d)}: ${c}/${tg}`} />;
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Section>
            </>
          )}
          {archived.length > 0 && (
            <Section title="Arquivados">
              <div className="group">{archived.map((h) => <div key={h.id} className="item"><span className="grow muted">{h.name}</span><button className="btn btn-sm" onClick={() => patch('habits', h.id, { archived: false })}>Reativar</button></div>)}</div>
            </Section>
          )}
        </>
      )}
      <RecordSheet open={ed.open} onClose={ed.close} collection="habits" title={ed.rec ? 'Editar hábito' : 'Novo hábito'} fields={fields} initial={ed.rec} defaults={{ days: [], target: 1, startDate: t }} what="este hábito"
        extra={(v) => ed.rec ? <button className="btn btn-block" onClick={() => { patch('habits', ed.rec!.id, { archived: true }); ed.close(); }}><Archive size={16} />Arquivar (mantém o histórico)</button> : null} />
    </div>
  );
}
