import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Printer } from 'lucide-react';
import { useLife, type LifeData } from '../lib/useLife';
import { addD, addM, fmtDuration, fmtFull, fmtMonth, fmtMonthShort, fmtShort, monthRange, today, weekRange } from '../lib/dates';
import { money, money0, num, pct, sum } from '../lib/format';
import { periodReport, type PeriodReport } from '../calc/report';
import { sleepMinutes } from '../calc/evolution';
import { Loading, PageHead, Section, Seg, Stat, toast } from '../ui/ui';
import { BarSeries, RankBars } from '../ui/charts';

type Kind = 'dia' | 'semana' | 'mes' | 'ano';

function rangeOf(kind: Kind, ref: string) {
  if (kind === 'dia') return { start: ref, end: ref, label: fmtFull(ref) };
  if (kind === 'semana') { const w = weekRange(ref); return { ...w, label: `${fmtShort(w.start)} a ${fmtShort(w.end)}` }; }
  if (kind === 'mes') { const m = monthRange(ref.slice(0, 7)); return { ...m, label: fmtMonth(ref.slice(0, 7)) }; }
  const y = ref.slice(0, 4);
  return { start: `${y}-01-01`, end: `${y}-12-31`, label: `Retrospectiva ${y}` };
}
const step = (kind: Kind, ref: string, n: number) => (kind === 'dia' ? addD(ref, n) : kind === 'semana' ? addD(ref, 7 * n) : kind === 'mes' ? addM(ref, n) : addM(ref, 12 * n));

export default function Reports() {
  const d = useLife();
  const [kind, setKind] = useState<Kind>('semana');
  const [ref, setRef] = useState(today());
  const r = rangeOf(kind, ref);
  const end = r.end > today() ? today() : r.end;
  const rep = useMemo(() => (d && r.start <= today() ? periodReport(d, r.start, end) : null), [d, kind, ref]);
  if (!d) return <div className="page"><Loading /></div>;
  const copy = async () => { if (!rep) return; try { await navigator.clipboard.writeText(toText(rep, r.label)); toast('Resumo copiado'); } catch { toast('Não foi possível copiar'); } };
  return (
    <div className="page report">
      <PageHead title="Relatórios" back actions={<span className="row no-print" style={{ gap: 4 }}><button className="icon-btn" aria-label="Copiar resumo em texto" onClick={copy}><Copy size={19} /></button><button className="icon-btn" aria-label="Imprimir ou salvar PDF" onClick={() => window.print()}><Printer size={19} /></button></span>} />
      <div className="no-print"><Seg value={kind} onChange={(k) => { setKind(k); setRef(today()); }} options={[{ id: 'dia', label: 'Dia' }, { id: 'semana', label: 'Semana' }, { id: 'mes', label: 'Mês' }, { id: 'ano', label: 'Ano' }]} /></div>
      <div className="row-between section">
        <button className="icon-btn solid no-print" aria-label="Período anterior" onClick={() => setRef(step(kind, ref, -1))}><ChevronLeft size={20} /></button>
        <span className="strong cap" style={{ textAlign: 'center' }}>{r.label}</span>
        <button className="icon-btn solid no-print" aria-label="Próximo período" disabled={r.end >= today()} onClick={() => setRef(step(kind, ref, 1))}><ChevronRight size={20} /></button>
      </div>
      {!rep ? <p className="muted">Período no futuro.</p> : <Body rep={rep} d={d} kind={kind} year={r.start.slice(0, 4)} />}
      <p className="xs muted mt">Tudo aqui vem dos seus registros. Áreas sem registros no período não aparecem.</p>
    </div>
  );
}

function Body({ rep, d, kind, year }: { rep: PeriodReport; d: LifeData; kind: Kind; year: string }) {
  const h = rep.habits, f = rep.finance, s = rep.study, t = rep.training;
  const empty = !h.scheduled && !rep.agenda.due && !rep.agenda.completed && !f && !s.minutes && !t.sessions && !t.cardioCount && !rep.sleep && !rep.spiritual.chapters && !rep.journal.entries;
  if (empty) return <div className="card"><p className="muted" style={{ margin: 0 }}>Nenhum registro neste período.</p></div>;
  return (
    <div className="stack-lg">
      {rep.index.score != null && (
        <div className="card row" style={{ gap: 16 }}>
          <span style={{ fontSize: 40, fontWeight: 700, color: 'var(--accent)' }} className="tnum">{rep.index.score}</span>
          <span className="small ink-2">Índice de Evolução do período · {rep.index.parts.filter((p) => p.value != null).map((p) => `${p.label} ${Math.round(p.value! * 100)}`).join(' · ')}</span>
        </div>
      )}
      {kind === 'ano' && <Year d={d} year={year} />}

      {(rep.agenda.due > 0 || rep.agenda.completed > 0 || h.scheduled > 0) && (
        <Section title="Disciplina">
          <div className="grid-3">
            {h.scheduled > 0 && <div className="card card-tight"><Stat k="Hábitos" n={pct(h.ratio ?? 0)} d={`${h.done} de ${h.scheduled} check-ins`} /></div>}
            {h.scheduled > 0 && rep.days > 1 && <div className="card card-tight"><Stat k="Dias perfeitos" n={h.perfectDays} d={`de ${rep.days}`} /></div>}
            {(rep.agenda.due > 0 || rep.agenda.completed > 0) && <div className="card card-tight"><Stat k="Tarefas" n={rep.agenda.completed} d={rep.agenda.due ? `${rep.agenda.doneOfDue} de ${rep.agenda.due} com prazo` : 'concluídas'} /></div>}
          </div>
          {h.perHabit.length > 0 && rep.days > 1 && <div className="card mt"><RankBars rows={h.perHabit.map((x) => ({ label: x.name, value: x.ratio ?? 0, sub: `${x.done}/${x.scheduled}` }))} fmt={(v) => pct(v)} max={1} /></div>}
        </Section>
      )}

      {f && (
        <Section title="Dinheiro">
          <div className="grid-2">
            <div className="card card-tight"><Stat k="Recebido" n={money0(f.received)} /></div>
            <div className="card card-tight"><Stat k="Gasto" n={money0(f.spent)} /></div>
            <div className="card card-tight"><Stat k="Investido" n={money0(f.invested)} /></div>
            <div className="card card-tight"><Stat k="Sobrou" n={<span className={f.left < 0 ? 'neg' : 'pos'}>{money0(f.left)}</span>} /></div>
          </div>
          {f.byCategory.length > 0 && <div className="card mt"><RankBars rows={f.byCategory.slice(0, 8).map((c) => ({ label: c.category, value: c.amount, sub: f.spent ? pct(c.amount / f.spent) : '' }))} fmt={money0} /></div>}
        </Section>
      )}

      {(s.minutes > 0 || s.simulados.length > 0) && (
        <Section title="Estudos">
          <div className="grid-3">
            <div className="card card-tight"><Stat k="Tempo" n={fmtDuration(s.minutes)} d={`${s.sessions} sessões`} /></div>
            <div className="card card-tight"><Stat k="Dias estudando" n={s.activeDays} d={`de ${rep.days}`} /></div>
            {s.questions > 0 && <div className="card card-tight"><Stat k="Questões" n={pct(s.correct / s.questions)} d={`${s.correct}/${s.questions}`} /></div>}
          </div>
          {s.bySubject.length > 1 && <div className="card mt"><RankBars rows={s.bySubject.slice(0, 8).map((x) => ({ label: x.name, value: x.minutes }))} fmt={(v) => fmtDuration(v)} /></div>}
          {s.simulados.length > 0 && <div className="group mt">{s.simulados.map((x, i) => <div key={i} className="item static"><span className="grow t">{x.name}</span><span className="s">{fmtShort(x.date)}</span><span className="v">{pct(x.ratio)}</span></div>)}</div>}
        </Section>
      )}

      {(t.sessions > 0 || t.cardioCount > 0) && (
        <Section title="Treinos">
          <div className="grid-3">
            <div className="card card-tight"><Stat k="Dias de treino" n={t.days} d={`${t.sessions} musculação · ${t.cardioCount} cardio`} /></div>
            {t.sessions > 0 && <div className="card card-tight"><Stat k="Séries" n={t.sets} d={`${num(t.volume / 1000, 1)} t de volume`} /></div>}
            {t.cardioKm > 0 && <div className="card card-tight"><Stat k="Distância" n={`${num(t.cardioKm, 1)} km`} /></div>}
          </div>
          {t.prs.length > 0 && <div className="group mt">{t.prs.map((p, i) => <div key={i} className="item static"><span className="grow t small">Recorde · {p}</span></div>)}</div>}
        </Section>
      )}

      {(rep.health.weightLast || rep.health.kcalAvg != null || rep.sleep) && (
        <Section title="Saúde e sono">
          <div className="grid-3">
            {rep.health.weightLast && <div className="card card-tight"><Stat k="Peso" n={`${num(rep.health.weightLast.kg, 1)} kg`} d={rep.health.weightFirst && rep.health.weightFirst !== rep.health.weightLast ? `${rep.health.weightLast.kg - rep.health.weightFirst.kg > 0 ? '+' : ''}${num(rep.health.weightLast.kg - rep.health.weightFirst.kg, 1)} kg no período` : fmtShort(rep.health.weightLast.date)} /></div>}
            {rep.health.kcalAvg != null && <div className="card card-tight"><Stat k="Calorias/dia" n={num(rep.health.kcalAvg)} d={`média de ${rep.health.mealDays} dias registrados`} /></div>}
            {rep.sleep && <div className="card card-tight"><Stat k="Sono médio" n={fmtDuration(Math.round(rep.sleep.avgMin))} d={`${rep.sleep.nights} noites${rep.sleep.quality ? ` · qualidade ${num(rep.sleep.quality, 1)}` : ''}`} /></div>}
          </div>
        </Section>
      )}

      {(rep.spiritual.chapters || rep.spiritual.prayers || rep.spiritual.church || rep.spiritual.answered) > 0 && (
        <Section title="Vida espiritual">
          <div className="kv card">
            <span>Capítulos lidos</span><span>{rep.spiritual.chapters}</span>
            <span>Orações registradas</span><span>{rep.spiritual.prayers}</span>
            <span>Presenças na igreja</span><span>{rep.spiritual.church}</span>
            <span>Orações respondidas</span><span>{rep.spiritual.answered}</span>
            <span>Reflexões e devocionais</span><span>{rep.spiritual.reflections}</span>
          </div>
        </Section>
      )}

      {(rep.couple.moments || rep.couple.dates || rep.couple.attitudes) > 0 && (
        <Section title="Relacionamento">
          <div className="kv card"><span>Momentos guardados</span><span>{rep.couple.moments}</span><span>Encontros realizados</span><span>{rep.couple.dates}</span><span>Atitudes praticadas</span><span>{rep.couple.attitudes}</span></div>
        </Section>
      )}

      {rep.projects.length > 0 && (
        <Section title="Projetos (caixa separado)">
          <div className="group">{rep.projects.map((p) => <div key={p.name} className="item static"><span className="grow t">{p.name}</span><span className="s">receitas {money0(p.rec)}</span><span className={`v ${p.result < 0 ? 'neg' : 'pos'}`}>{money(p.result)}</span></div>)}</div>
        </Section>
      )}

      {(rep.goalsDone.length > 0 || rep.journal.wins.length > 0) && (
        <Section title="Conquistas">
          <div className="group">{[...rep.goalsDone.map((g) => `Meta concluída: ${g}`), ...rep.journal.wins].map((w, i) => <div key={i} className="item static"><span className="grow t small">{w}</span></div>)}</div>
        </Section>
      )}
    </div>
  );
}

function Year({ d, year }: { d: LifeData; year: string }) {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= today().slice(0, 7));
  const rows = months.map((m) => {
    const inM = (x?: string) => !!x && x.startsWith(m);
    return {
      mes: fmtMonthShort(m),
      recebido: sum(d.txs.filter((t) => t.type === 'receita' && t.paid !== false && inM(t.date)).map((t) => t.amount)),
      gasto: sum(d.txs.filter((t) => t.type === 'despesa' && t.category !== 'Investimentos' && (t.paid !== false || t.cardId) && inM(t.date)).map((t) => t.amount)),
      estudo: Math.round(sum(d.studySessions.filter((x) => inM(x.date)).map((x) => Number(x.minutes) || 0)) / 6) / 10,
      treinos: new Set([...d.workoutSessions.filter((w) => w.status !== 'andamento'), ...d.cardio].filter((x) => inM(x.date)).map((x) => x.date)).size,
      sono: (() => { const sl = d.sleep.filter((x) => inM(x.date)); return sl.length ? Math.round((sum(sl.map(sleepMinutes)) / sl.length / 60) * 10) / 10 : null; })(),
    };
  });
  const any = (k: keyof (typeof rows)[0]) => rows.some((r) => Number(r[k]) > 0);
  return (
    <>
      {(any('recebido') || any('gasto')) && <Section title="Dinheiro por mês"><div className="card"><BarSeries data={rows} x="mes" series={[{ key: 'recebido', name: 'Recebido' }, { key: 'gasto', name: 'Gasto' }]} fmt={money0} height={200} /></div></Section>}
      {any('estudo') && <Section title="Horas de estudo por mês"><div className="card"><BarSeries data={rows} x="mes" series={[{ key: 'estudo', name: 'Horas' }]} fmt={(v) => `${num(v, 1)} h`} height={170} /></div></Section>}
      {any('treinos') && <Section title="Dias de treino por mês"><div className="card"><BarSeries data={rows} x="mes" series={[{ key: 'treinos', name: 'Dias' }]} height={170} /></div></Section>}
      {any('sono') && <Section title="Sono médio por mês"><div className="card"><BarSeries data={rows} x="mes" series={[{ key: 'sono', name: 'Horas' }]} fmt={(v) => `${num(v, 1)} h`} height={170} /></div></Section>}
    </>
  );
}

function toText(r: PeriodReport, label: string) {
  const L: string[] = [`GC LIFE OS — ${label}`, ''];
  if (r.index.score != null) L.push(`Índice de Evolução: ${r.index.score}`);
  if (r.habits.scheduled) L.push(`Hábitos: ${r.habits.done}/${r.habits.scheduled} (${pct(r.habits.ratio ?? 0)})`);
  if (r.agenda.completed) L.push(`Tarefas concluídas: ${r.agenda.completed}`);
  if (r.finance) L.push(`Recebido ${money(r.finance.received)} · Gasto ${money(r.finance.spent)} · Investido ${money(r.finance.invested)} · Sobrou ${money(r.finance.left)}`);
  if (r.study.minutes) L.push(`Estudos: ${fmtDuration(r.study.minutes)} em ${r.study.activeDays} dias`);
  if (r.training.days) L.push(`Treinos: ${r.training.days} dias${r.training.cardioKm ? ` · ${num(r.training.cardioKm, 1)} km de cardio` : ''}`);
  if (r.sleep) L.push(`Sono médio: ${fmtDuration(Math.round(r.sleep.avgMin))}`);
  if (r.spiritual.chapters) L.push(`Bíblia: ${r.spiritual.chapters} capítulos`);
  [...r.goalsDone.map((g) => `Meta concluída: ${g}`), ...r.journal.wins].forEach((w) => L.push(`• ${w}`));
  return L.join('\n');
}
