import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check as CheckIcon, Dumbbell, Footprints, Info, Play, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { patch, put, useAll, useDoc, type Rec } from '../db/db';
import type { Settings } from '../types';
import { EXERCISES, GROUPS, exerciseImg, type Exercise } from '../content/exercises';
import { CARDIO_KINDS, exerciseHistory, lastSets, newRecords, pace, parseGpx, personalRecords, planForDay, sessionSets, sessionVolume, type WExercise, type WSet } from '../calc/workout';
import { addD, fmtDuration, fmtFull, fmtShort, monthKey, nowTime, today, weekRange, weekdayShort } from '../lib/dates';
import { local } from '../lib/local';
import { num, sum } from '../lib/format';
import { Chips, confirmDialog, confirmRemove, Empty, Field, Item, PageHead, RecordSheet, Section, Sheet, Stat, toast, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries, LineSeries } from '../ui/charts';

type Ex = Exercise & { imgUrl?: string; custom?: boolean; rec?: Rec };
type Tab = 'fichas' | 'historico' | 'progresso' | 'cardio' | 'exercicios';

export function useExercises(): Ex[] {
  const custom = useAll('customExercises') || [];
  return useMemo(() => [
    ...EXERCISES,
    ...custom.map((c) => ({ id: c.id, name: c.name, group: c.group || 'Cardio', muscles: c.muscles || '', equipment: c.equipment || '', how: String(c.how || '').split('\n').map((x: string) => x.trim()).filter(Boolean), tips: c.tips, imgUrl: c.imgUrl, custom: true, rec: c })),
  ], [custom]);
}

export default function Workouts() {
  const sessions = useAll('workoutSessions') || [];
  const active = sessions.find((s) => s.status === 'andamento');
  const [tab, setTab] = useState<Tab>('fichas');
  if (active) return <div className="page"><PageHead title={active.planName || 'Treino'} back sub={`Em andamento desde ${active.start}`} /><SessionEditor initial={active} sessions={sessions} mode="live" /></div>;
  return (
    <div className="page">
      <PageHead title="Treinos" back />
      <div className="seg" style={{ width: '100%' }}>
        {([['fichas', 'Fichas'], ['historico', 'Histórico'], ['progresso', 'Progresso'], ['cardio', 'Cardio'], ['exercicios', 'Exercícios']] as [Tab, string][]).map(([id, l]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      {tab === 'fichas' && <Plans sessions={sessions} />}
      {tab === 'historico' && <History sessions={sessions} />}
      {tab === 'progresso' && <Progress sessions={sessions} />}
      {tab === 'cardio' && <Cardio />}
      {tab === 'exercicios' && <Library sessions={sessions} />}
    </div>
  );
}

/* ------------------------------ Fichas ------------------------------ */

const TEMPLATE: { name: string; focus: string; ex: string[] }[] = [
  { name: 'Treino A', focus: 'Peito e tríceps', ex: ['supino-reto', 'supino-inclinado-halteres', 'voador', 'triceps-pulley', 'triceps-frances'] },
  { name: 'Treino B', focus: 'Costas e bíceps', ex: ['puxada-frente', 'remada-curvada', 'remada-baixa', 'rosca-direta', 'rosca-martelo'] },
  { name: 'Treino C', focus: 'Pernas', ex: ['agachamento', 'leg-press', 'cadeira-extensora', 'mesa-flexora', 'panturrilha-pe'] },
  { name: 'Treino D', focus: 'Ombros e abdômen', ex: ['desenvolvimento-halteres', 'elevacao-lateral', 'crucifixo-inverso', 'encolhimento', 'prancha'] },
  { name: 'Treino E', focus: 'Posterior e glúteos', ex: ['stiff', 'elevacao-pelvica', 'afundo', 'cadeira-flexora', 'abdominal'] },
];

async function startSession(plan: Rec | null, sessions: Rec[]) {
  const exercises: WExercise[] = (plan?.exercises || []).map((pe: any) => {
    const n = Math.max(1, Number(pe.sets) || 3);
    return { exId: pe.exId, name: pe.name, rest: Number(pe.rest) || 90, target: `${n} × ${pe.reps || '—'}`, notes: pe.notes, sets: Array.from({ length: n }, () => ({ kg: null, reps: null, done: false })) };
  });
  await put('workoutSessions', { date: today(), start: nowTime(), startedAt: Date.now(), status: 'andamento', planId: plan?.id || null, planName: plan?.name || 'Treino livre', focus: plan?.focus || '', exercises });
  void sessions;
}

function Plans({ sessions }: { sessions: Rec[] }) {
  const plans = useAll('workoutPlans', (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name)) || [];
  const settings = useDoc<Settings>('settings');
  const exercises = useExercises();
  const [edit, setEdit] = useState<Rec | 'new' | null>(null);
  const [log, setLog] = useState<Rec | null>(null);
  const active = plans.filter((p) => !p.archived);
  const todayPlan = planForDay(active, sessions, today());
  const wk = weekRange(today());
  const weekCount = new Set(sessions.filter((s) => s.status !== 'andamento' && s.date >= wk.start && s.date <= wk.end).map((s) => s.date)).size;
  const goal = settings?.workoutsPerWeek;
  const useTemplate = async () => {
    const ok = await confirmDialog({ title: 'Criar fichas A–E sugeridas?', message: 'São 5 fichas de partida (3 séries de 8–12, 90 s de descanso, sem cargas). Você pode editar tudo depois.', ok: 'Criar fichas' });
    if (!ok) return;
    for (const [i, t] of TEMPLATE.entries()) {
      await put('workoutPlans', { name: t.name, focus: t.focus, order: i, exercises: t.ex.map((id) => ({ exId: id, name: exercises.find((e) => e.id === id)?.name || id, sets: 3, reps: '8–12', rest: 90 })) });
    }
    toast('Fichas criadas');
  };
  return (
    <>
      <div className="grid-2 section">
        <div className="card card-tight"><Stat k="Nesta semana" n={`${weekCount}${goal ? ` de ${goal}` : ''}`} d={goal ? 'dias de treino' : 'defina a meta em Perfil → Metas'} /></div>
        <div className="card card-tight"><Stat k="Total registrado" n={sessions.filter((s) => s.status !== 'andamento').length} d="treinos" /></div>
      </div>
      {todayPlan && (
        <div className="card section stack-sm" style={{ borderColor: 'var(--accent)' }}>
          <span className="small muted">Treino de hoje · {todayPlan.why}</span>
          <div className="row-between"><span><span className="strong" style={{ fontSize: 19 }}>{todayPlan.plan.name}</span>{todayPlan.plan.focus && <span className="muted"> · {todayPlan.plan.focus}</span>}</span></div>
          <button className="btn btn-primary btn-block" onClick={() => startSession(todayPlan.plan, sessions)}><Play size={16} />Começar treino</button>
        </div>
      )}
      <Section title="Minhas fichas" action={<button className="link" onClick={() => setEdit('new')}>Nova ficha</button>}>
        {active.length ? (
          <div className="group">
            {active.map((p) => (
              <Item key={p.id} icon={<Dumbbell size={16} />} title={`${p.name}${p.focus ? ' · ' + p.focus : ''}`} sub={`${(p.exercises || []).length} exercícios${(p.weekdays || []).length ? ' · ' + p.weekdays.map((d: number) => weekdayShort[d]).join(', ') : ''}`} onClick={() => setEdit(p)} right={<button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); startSession(p, sessions); }}><Play size={14} />Iniciar</button>} />
            ))}
          </div>
        ) : (
          <div className="card"><Empty title="Nenhuma ficha" text="Monte suas fichas de treino ou comece pelo modelo A–E e ajuste." action={<div className="row" style={{ justifyContent: 'center' }}><button className="btn btn-primary btn-sm" onClick={() => setEdit('new')}>Criar ficha</button><button className="btn btn-sm" onClick={useTemplate}>Usar modelo A–E</button></div>} /></div>
        )}
      </Section>
      <div className="grid-2 mt">
        <button className="btn" onClick={() => startSession(null, sessions)}><Play size={16} />Treino livre</button>
        <button className="btn" onClick={() => setLog({ date: addD(today(), -1), planName: 'Treino', exercises: [], status: 'concluido' } as any)}><Plus size={16} />Treino já feito</button>
      </div>
      {plans.some((p) => p.archived) && <Section title="Arquivadas"><div className="group">{plans.filter((p) => p.archived).map((p) => <Item key={p.id} title={p.name} sub="Arquivada" onClick={() => setEdit(p)} chevron />)}</div></Section>}
      <PlanSheet plan={edit} onClose={() => setEdit(null)} count={plans.length} />
      <Sheet open={!!log} onClose={() => setLog(null)} title="Registrar treino" wide>{log && <SessionEditor initial={log} sessions={sessions} mode="edit" onDone={() => setLog(null)} />}</Sheet>
    </>
  );
}

function PlanSheet({ plan, onClose, count }: { plan: Rec | 'new' | null; onClose: () => void; count: number }) {
  const [d, setD] = useState<any>(null);
  const [picker, setPicker] = useState(false);
  useEffect(() => { if (plan) setD(plan === 'new' ? { name: '', focus: '', weekdays: [], exercises: [], order: count } : JSON.parse(JSON.stringify(plan))); }, [plan]);
  if (!plan || !d) return null;
  const setEx = (i: number, k: string, v: any) => setD({ ...d, exercises: d.exercises.map((e: any, j: number) => (j === i ? { ...e, [k]: v } : e)) });
  const move = (i: number, by: number) => { const a = [...d.exercises]; const [x] = a.splice(i, 1); a.splice(i + by, 0, x); setD({ ...d, exercises: a }); };
  const save = async () => { if (!d.name.trim()) return toast('Dê um nome à ficha'); await put('workoutPlans', d); toast('Ficha salva'); onClose(); };
  return (
    <Sheet open onClose={onClose} title={plan === 'new' ? 'Nova ficha' : 'Editar ficha'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>} wide>
      <div className="form">
        <div className="form-row"><Field label="Nome"><input className="input" value={d.name} placeholder="Treino A" onChange={(e) => setD({ ...d, name: e.target.value })} /></Field><Field label="Foco"><input className="input" value={d.focus || ''} placeholder="Peito e tríceps" onChange={(e) => setD({ ...d, focus: e.target.value })} /></Field></div>
        <div className="field"><span>Dias fixos (opcional)</span><Chips multi value={(d.weekdays || []).map(String)} onChange={(w: string[]) => setD({ ...d, weekdays: w.map(Number) })} options={[1, 2, 3, 4, 5, 6, 0].map((i) => ({ id: String(i), label: weekdayShort[i] }))} /><em className="hint" style={{ fontStyle: 'normal' }}>Sem dias fixos, o app sugere a próxima ficha da sequência.</em></div>
        <div className="field"><span>Exercícios</span>
          {d.exercises.length === 0 && <p className="small muted">Nenhum exercício ainda.</p>}
          {d.exercises.map((e: any, i: number) => (
            <div key={i} className="card-flat stack-sm">
              <div className="row-between"><span className="strong small grow ellipsis">{i + 1}. {e.name}</span>
                <span className="row" style={{ gap: 2 }}>
                  <button className="icon-btn" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
                  <button className="icon-btn" aria-label="Descer" disabled={i === d.exercises.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
                  <button className="icon-btn" aria-label="Remover exercício" onClick={() => setD({ ...d, exercises: d.exercises.filter((_: any, j: number) => j !== i) })}><Trash2 size={15} /></button>
                </span>
              </div>
              <div className="form-row-3">
                <Field label="Séries"><input className="input tnum" type="number" inputMode="numeric" value={e.sets ?? ''} onChange={(x) => setEx(i, 'sets', Number(x.target.value) || null)} /></Field>
                <Field label="Repetições"><input className="input" value={e.reps ?? ''} placeholder="8–12" onChange={(x) => setEx(i, 'reps', x.target.value)} /></Field>
                <Field label="Descanso (s)"><input className="input tnum" type="number" inputMode="numeric" value={e.rest ?? ''} onChange={(x) => setEx(i, 'rest', Number(x.target.value) || null)} /></Field>
              </div>
              <input className="input" value={e.notes || ''} placeholder="Observação (técnica, máquina, ajuste…)" onChange={(x) => setEx(i, 'notes', x.target.value)} />
            </div>
          ))}
          <button className="btn" onClick={() => setPicker(true)}><Plus size={16} />Adicionar exercício</button>
        </div>
        {plan !== 'new' && (
          <div className="grid-2">
            <button className="btn" onClick={async () => { await patch('workoutPlans', plan.id, { archived: !plan.archived }); toast(plan.archived ? 'Ficha reativada' : 'Ficha arquivada'); onClose(); }}>{plan.archived ? 'Reativar' : 'Arquivar'}</button>
            <button className="btn btn-danger" onClick={async () => { if (await confirmRemove('workoutPlans', plan, 'esta ficha')) onClose(); }}>Excluir</button>
          </div>
        )}
      </div>
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(x) => setD((p: any) => ({ ...p, exercises: [...p.exercises, { exId: x.id, name: x.name, sets: 3, reps: '8–12', rest: x.cardio ? 0 : 90 }] }))} />
    </Sheet>
  );
}

/* ----------------------- Sessão (ao vivo e edição) ----------------------- */

function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, '0')}`;

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const c = new Ctx(); const o = c.createOscillator(); const g = c.createGain();
    o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.35);
  } catch { /* sem áudio */ }
  navigator.vibrate?.([200, 100, 200]);
}

function RestBar() {
  const [end, setEnd] = useState<number>(() => Number(local.get('restEnd') || 0));
  const now = useNow(250);
  useEffect(() => { const f = () => setEnd(Number(local.get('restEnd') || 0)); window.addEventListener('gc-rest', f); return () => window.removeEventListener('gc-rest', f); }, []);
  const left = (end - now) / 1000;
  const fired = useRef(0);
  useEffect(() => { if (end && left <= 0 && fired.current !== end) { fired.current = end; beep(); toast('Descanso concluído'); local.set('restEnd', ''); setEnd(0); } }, [left, end]);
  if (!end || left <= 0) return null;
  const set = (v: number) => { local.set('restEnd', v ? String(v) : ''); setEnd(v); };
  return (
    <div className="rest-bar" role="timer" aria-live="off">
      <span className="small muted">Descanso</span>
      <span className="tnum strong" style={{ fontSize: 26 }}>{mmss(left)}</span>
      <span className="row" style={{ gap: 6 }}>
        <button className="btn btn-sm" onClick={() => set(end - 15000)}>−15</button>
        <button className="btn btn-sm" onClick={() => set(end + 15000)}>+15</button>
        <button className="btn btn-sm btn-primary" onClick={() => set(0)}>Pular</button>
      </span>
    </div>
  );
}
const startRest = (sec: number) => { if (!sec) return; local.set('restEnd', String(Date.now() + sec * 1000)); window.dispatchEvent(new Event('gc-rest')); };

function SessionEditor({ initial, sessions, mode, onDone }: { initial: Rec; sessions: Rec[]; mode: 'live' | 'edit'; onDone?: () => void }) {
  const [s, setS] = useState<Rec>(() => JSON.parse(JSON.stringify(initial)));
  const [picker, setPicker] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const exercises = useExercises();
  const now = useNow(1000);
  const first = useRef(true);
  // Sessão ao vivo: salva automaticamente (com pequeno atraso) para não perder nada ao fechar o app.
  useEffect(() => {
    if (mode !== 'live') return;
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => patch('workoutSessions', s.id, { exercises: s.exercises, notes: s.notes, effort: s.effort }), 500);
    return () => clearTimeout(t);
  }, [s, mode]);
  const exs: WExercise[] = s.exercises || [];
  const setExs = (f: (a: WExercise[]) => WExercise[]) => setS((p) => ({ ...p, exercises: f(p.exercises || []) }));
  const setSet = (i: number, j: number, ch: Partial<WSet>) => setExs((a) => a.map((e, x) => (x === i ? { ...e, sets: e.sets.map((st, y) => (y === j ? { ...st, ...ch } : st)) } : e)));
  const prevOf = useMemo(() => Object.fromEntries(exs.map((e) => [e.exId, lastSets(sessions, e.exId, s.id)])), [exs.map((e) => e.exId).join(), sessions.length]);

  const toggle = (i: number, j: number) => {
    const e = exs[i], st = e.sets[j];
    if (st.done) return setSet(i, j, { done: false });
    const prev = prevOf[e.exId]?.sets[j] || prevOf[e.exId]?.sets.at(-1);
    const reps = st.reps ?? prev?.reps ?? null;
    const kg = st.kg ?? prev?.kg ?? null;
    if (!reps) return toast('Informe as repetições');
    setSet(i, j, { done: true, reps, kg });
    if (mode === 'live') startRest(e.rest ?? 90);
  };
  const finish = async () => {
    const cleaned = exs.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length);
    if (!cleaned.length) return toast('Conclua ao menos uma série (toque no ✓)');
    const pending = sum(exs.map((e) => e.sets.filter((x) => !x.done).length));
    if (mode === 'live' && pending && !(await confirmDialog({ title: 'Finalizar treino?', message: `${pending} série(s) não marcadas serão descartadas.`, ok: 'Finalizar' }))) return;
    const durationMin = mode === 'live' ? Math.max(1, Math.round((Date.now() - (s.startedAt || Date.now())) / 60000)) : Number(s.durationMin) || null;
    const rec = { ...s, exercises: cleaned, status: 'concluido', end: mode === 'live' ? nowTime() : s.end, durationMin };
    const prs = newRecords(rec, sessions);
    await put('workoutSessions', rec);
    local.set('restEnd', ''); window.dispatchEvent(new Event('gc-rest'));
    toast(prs.length ? `Treino salvo · novo recorde: ${prs[0]}${prs.length > 1 ? ` e mais ${prs.length - 1}` : ''}` : 'Treino salvo');
    onDone?.();
  };
  const discard = async () => {
    if (mode === 'edit' && !s.id) return onDone?.();
    if (!(await confirmDialog({ title: mode === 'live' ? 'Descartar treino em andamento?' : 'Excluir este treino?', message: 'Ele vai para a Lixeira e pode ser restaurado.', ok: mode === 'live' ? 'Descartar' : 'Excluir', danger: true }))) return;
    await patch('workoutSessions', s.id, { deleted: 1, deletedAt: Date.now() });
    local.set('restEnd', ''); window.dispatchEvent(new Event('gc-rest'));
    toast(mode === 'live' ? 'Treino descartado' : 'Treino excluído');
    onDone?.();
  };
  const elapsed = (now - (s.startedAt || now)) / 1000;
  const doneCount = sum(exs.map((e) => e.sets.filter((x) => x.done).length));
  return (
    <div className="stack">
      {mode === 'live' ? (
        <div className="grid-3">
          <div className="card card-tight"><Stat k="Tempo" n={<span className="tnum">{Math.floor(elapsed / 3600) ? `${Math.floor(elapsed / 3600)}:` : ''}{mmss(elapsed % 3600)}</span>} /></div>
          <div className="card card-tight"><Stat k="Séries" n={doneCount} /></div>
          <div className="card card-tight"><Stat k="Volume" n={`${num(sessionVolume(s))} kg`} /></div>
        </div>
      ) : (
        <div className="form-row-3">
          <Field label="Data"><input className="input" type="date" max={today()} value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} /></Field>
          <Field label="Nome"><input className="input" value={s.planName || ''} onChange={(e) => setS({ ...s, planName: e.target.value })} /></Field>
          <Field label="Duração (min)"><input className="input tnum" type="number" value={s.durationMin ?? ''} onChange={(e) => setS({ ...s, durationMin: Number(e.target.value) || null })} /></Field>
        </div>
      )}
      {exs.map((e, i) => {
        const prev = prevOf[e.exId];
        return (
          <div key={i} className="card stack-sm">
            <div className="row-between">
              <button className="row" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', gap: 6, color: 'inherit' }} onClick={() => setInfo(e.exId)}><span className="strong">{e.name}</span><Info size={15} color="var(--muted)" /></button>
              <button className="icon-btn" aria-label={`Remover ${e.name}`} onClick={() => setExs((a) => a.filter((_, x) => x !== i))}><X size={16} /></button>
            </div>
            <span className="xs muted">{[e.target && `Meta ${e.target}`, e.rest ? `descanso ${e.rest}s` : '', prev ? `última vez (${fmtShort(prev.date)}): ${prev.sets.map((x) => `${num(x.kg || 0)}×${x.reps}`).join(', ')}` : 'primeira vez', e.notes].filter(Boolean).join(' · ')}</span>
            <div className="set-grid xs muted"><span>Série</span><span>kg</span><span>reps</span><span /></div>
            {e.sets.map((st, j) => {
              const p = prev?.sets[j] || prev?.sets.at(-1);
              return (
                <div key={j} className={`set-grid ${st.done ? 'done' : ''}`}>
                  <span className="tnum strong">{j + 1}</span>
                  <input className="input tnum" type="number" inputMode="decimal" step="0.5" aria-label={`Carga da série ${j + 1}`} placeholder={p?.kg != null ? String(p.kg) : '0'} value={st.kg ?? ''} onChange={(x) => setSet(i, j, { kg: x.target.value === '' ? null : Number(x.target.value) })} />
                  <input className="input tnum" type="number" inputMode="numeric" aria-label={`Repetições da série ${j + 1}`} placeholder={p?.reps != null ? String(p.reps) : ''} value={st.reps ?? ''} onChange={(x) => setSet(i, j, { reps: x.target.value === '' ? null : Number(x.target.value) })} />
                  <button className={`set-check ${st.done ? 'on' : ''}`} aria-label={st.done ? `Desmarcar série ${j + 1}` : `Concluir série ${j + 1}`} aria-pressed={!!st.done} onClick={() => toggle(i, j)}><CheckIcon size={18} /></button>
                </div>
              );
            })}
            <div className="row">
              <button className="btn btn-sm grow" onClick={() => setExs((a) => a.map((x, k) => (k === i ? { ...x, sets: [...x.sets, { kg: x.sets.at(-1)?.kg ?? null, reps: null, done: false }] } : x)))}><Plus size={14} />Série</button>
              {e.sets.length > 1 && <button className="btn btn-sm" onClick={() => setExs((a) => a.map((x, k) => (k === i ? { ...x, sets: x.sets.slice(0, -1) } : x)))}>Remover última</button>}
            </div>
          </div>
        );
      })}
      <button className="btn" onClick={() => setPicker(true)}><Plus size={16} />Adicionar exercício</button>
      <Field label="Anotações"><textarea className="textarea" value={s.notes || ''} placeholder="Como foi o treino, dores, ajustes…" onChange={(e) => setS({ ...s, notes: e.target.value })} /></Field>
      <div className="field"><span>Esforço percebido</span><Chips value={String(s.effort || '')} onChange={(v: string) => setS({ ...s, effort: Number(v) })} options={[['1', 'Leve'], ['2', 'Moderado'], ['3', 'Forte'], ['4', 'Muito forte'], ['5', 'Máximo']].map(([id, label]) => ({ id, label }))} /></div>
      <div className="grid-2">
        <button className="btn btn-danger" onClick={discard}>{mode === 'live' ? 'Descartar' : s.id ? 'Excluir' : 'Cancelar'}</button>
        <button className="btn btn-primary" onClick={finish}>{mode === 'live' ? 'Finalizar treino' : 'Salvar treino'}</button>
      </div>
      {mode === 'live' && <RestBar />}
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(x) => setExs((a) => [...a, { exId: x.id, name: x.name, rest: x.cardio ? 0 : 90, sets: [{ kg: null, reps: null, done: false }, { kg: null, reps: null, done: false }, { kg: null, reps: null, done: false }] }])} />
      <ExerciseDetail ex={exercises.find((x) => x.id === info) || null} sessions={sessions} onClose={() => setInfo(null)} />
    </div>
  );
}

/* ------------------------------ Histórico ------------------------------ */

function History({ sessions }: { sessions: Rec[] }) {
  const [edit, setEdit] = useState<Rec | null>(null);
  const list = sessions.filter((s) => s.status !== 'andamento').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const months = [...new Set(list.map((s) => s.date.slice(0, 7)))];
  if (!list.length) return <div className="card section"><Empty title="Nenhum treino registrado" text="Inicie uma ficha ou registre um treino passado na aba Fichas." /></div>;
  return (
    <>
      {months.map((m) => (
        <Section key={m} title={fmtFull(m + '-01').replace(/^\d+ de /, '')}>
          <div className="group">
            {list.filter((s) => s.date.startsWith(m)).map((s) => <Item key={s.id} icon={<Dumbbell size={16} />} title={s.planName} sub={[fmtFull(s.date), s.durationMin ? fmtDuration(s.durationMin) : '', `${sessionSets(s)} séries`, `${(s.exercises || []).length} exercícios`].filter(Boolean).join(' · ')} value={`${num(sessionVolume(s))} kg`} onClick={() => setEdit(s)} chevron />)}
          </div>
        </Section>
      ))}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Treino" wide>{edit && <SessionEditor key={edit.id} initial={edit} sessions={sessions} mode="edit" onDone={() => setEdit(null)} />}</Sheet>
    </>
  );
}

/* ------------------------------ Progresso ------------------------------ */

function Progress({ sessions }: { sessions: Rec[] }) {
  const settings = useDoc<Settings>('settings');
  const done = sessions.filter((s) => s.status !== 'andamento');
  const prs = [...personalRecords(done).values()].sort((a, b) => a.name.localeCompare(b.name));
  const [exId, setExId] = useState<string>('');
  useEffect(() => { if (!exId && prs.length) { const counts = new Map<string, number>(); done.forEach((s) => (s.exercises || []).forEach((e: WExercise) => counts.set(e.exId, (counts.get(e.exId) || 0) + 1))); setExId([...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || prs[0].exId); } }, [prs.length]);
  const hist = exId ? exerciseHistory(done, exId) : [];
  const since = addD(today(), -29);
  const last30 = done.filter((s) => s.date >= since);
  const weeks = Array.from({ length: 8 }, (_, i) => weekRange(addD(today(), -7 * (7 - i))));
  const weekly = weeks.map((w) => ({ semana: fmtShort(w.start), treinos: new Set(done.filter((s) => s.date >= w.start && s.date <= w.end).map((s) => s.date)).size, series: sum(done.filter((s) => s.date >= w.start && s.date <= w.end).map(sessionSets)) }));
  if (!done.length) return <div className="card section"><Empty title="Sem dados ainda" text="O progresso aparece depois dos primeiros treinos registrados." /></div>;
  return (
    <>
      <div className="grid-3 section">
        <div className="card card-tight"><Stat k="Treinos (30 dias)" n={new Set(last30.map((s) => s.date)).size} /></div>
        <div className="card card-tight"><Stat k="Séries (30 dias)" n={sum(last30.map(sessionSets))} /></div>
        <div className="card card-tight"><Stat k="Volume (30 dias)" n={`${num(sum(last30.map(sessionVolume)) / 1000, 1)} t`} /></div>
      </div>
      <Section title="Dias de treino por semana">
        <div className="card"><BarSeries data={weekly} x="semana" series={[{ key: 'treinos', name: 'Dias de treino' }]} refY={settings?.workoutsPerWeek || undefined} refLabel={settings?.workoutsPerWeek ? 'meta' : undefined} height={180} /></div>
      </Section>
      <Section title="Progressão de carga">
        <div className="card stack">
          <select className="select" value={exId} onChange={(e) => setExId(e.target.value)} aria-label="Exercício">{prs.map((p) => <option key={p.exId} value={p.exId}>{p.name}</option>)}</select>
          {hist.length > 1 ? <LineSeries data={hist.map((h) => ({ data: fmtShort(h.date), carga: h.topKg, rm: h.best1rm }))} x="data" series={[{ key: 'carga', name: 'Maior carga (kg)' }, { key: 'rm', name: '1RM estimado (kg)' }]} fmt={(v) => `${num(v, 1)} kg`} /> : <p className="small muted">Registre este exercício em pelo menos dois treinos para ver a evolução.</p>}
          {hist.length > 0 && (
            <div className="table-wrap"><table className="table"><thead><tr><th>Data</th><th>Melhor série</th><th>1RM est.</th><th>Volume</th></tr></thead><tbody>{[...hist].reverse().slice(0, 10).map((h, i) => <tr key={i}><td>{fmtShort(h.date)}</td><td className="tnum">{num(h.topKg)} kg × {h.topReps}</td><td className="tnum">{num(h.best1rm, 1)} kg</td><td className="tnum">{num(h.volume)} kg</td></tr>)}</tbody></table></div>
          )}
          <p className="xs muted">1RM estimado pela fórmula de Epley: carga × (1 + repetições ÷ 30).</p>
        </div>
      </Section>
      <Section title="Recordes pessoais">
        <div className="group">{prs.map((p) => <Item key={p.exId} title={p.name} sub={`Maior carga em ${fmtFull(p.date)} · 1RM est. ${num(p.best1rm, 1)} kg`} value={`${num(p.kg)} kg × ${p.reps}`} onClick={() => setExId(p.exId)} />)}</div>
      </Section>
    </>
  );
}

/* ------------------------------ Cardio ------------------------------ */

function Cardio() {
  const runs = useAll('cardio', (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) || [];
  const ed = useEditor();
  const file = useRef<HTMLInputElement>(null);
  const fields: FieldDef[] = [
    { key: 'date', label: 'Data', type: 'date', required: true },
    { key: 'kind', label: 'Atividade', type: 'chips', options: CARDIO_KINDS },
    { key: 'km', label: 'Distância (km)', type: 'number', step: 0.01 },
    { key: 'minutes', label: 'Tempo total (min)', type: 'number', required: true, step: 0.1 },
    { key: 'start', label: 'Horário', type: 'time' },
    { key: 'avgHr', label: 'Frequência cardíaca média (opcional)', type: 'number' },
    { key: 'notes', label: 'Observação', type: 'textarea' },
  ];
  const month = runs.filter((r) => r.date.startsWith(monthKey()));
  const withKm = runs.filter((r) => r.kind === 'corrida' && Number(r.km) >= 1 && Number(r.minutes) > 0);
  const best = withKm.sort((a, b) => a.minutes / a.km - b.minutes / b.km)[0];
  const longest = [...runs].sort((a, b) => (b.km || 0) - (a.km || 0))[0];
  const weeks = Array.from({ length: 12 }, (_, i) => weekRange(addD(today(), -7 * (11 - i))));
  const weekly = weeks.map((w) => ({ semana: fmtShort(w.start), km: Math.round(sum(runs.filter((r) => r.date >= w.start && r.date <= w.end).map((r) => Number(r.km) || 0)) * 10) / 10 }));
  const importGpx = async (f: File) => {
    try {
      const g = parseGpx(await f.text());
      if (g.date && runs.some((r) => r.date === g.date && Math.abs((r.km || 0) - g.km) < 0.05)) return toast('Essa atividade já foi importada');
      await put('cardio', { date: g.date || today(), kind: g.kind, km: g.km, minutes: g.minutes, start: g.start, notes: g.name, source: 'GPX' });
      toast(`Importado: ${num(g.km, 2)} km${g.minutes ? ` em ${fmtDuration(Math.round(g.minutes))}` : ''}`);
    } catch (e: any) { toast(e.message || 'Não foi possível ler o GPX'); }
  };
  return (
    <>
      <div className="grid-3 section">
        <div className="card card-tight"><Stat k="Neste mês" n={`${num(sum(month.map((r) => Number(r.km) || 0)), 1)} km`} d={`${month.length} atividades`} /></div>
        <div className="card card-tight"><Stat k="Melhor ritmo" n={best ? pace(best.minutes, best.km) : '—'} d={best ? `${num(best.km, 1)} km · ${fmtShort(best.date)}` : 'corridas de 1 km ou mais'} /></div>
        <div className="card card-tight"><Stat k="Mais longa" n={longest?.km ? `${num(longest.km, 1)} km` : '—'} d={longest?.km ? fmtShort(longest.date) : undefined} /></div>
      </div>
      <div className="grid-2 mt">
        <button className="btn btn-primary" onClick={ed.create}><Footprints size={16} />Registrar atividade</button>
        <button className="btn" onClick={() => file.current?.click()}><Upload size={16} />Importar GPX</button>
        <input ref={file} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importGpx(f); e.target.value = ''; }} />
      </div>
      <Section title="Quilômetros por semana">
        <div className="card"><BarSeries data={weekly} x="semana" series={[{ key: 'km', name: 'km' }]} fmt={(v) => `${num(v, 1)} km`} height={180} /></div>
      </Section>
      <Section title="Atividades">
        {runs.length ? <div className="group">{runs.map((r) => <Item key={r.id} icon={<Footprints size={16} />} title={`${CARDIO_KINDS.find((k) => k.id === r.kind)?.label || 'Atividade'}${r.km ? ` · ${num(r.km, 2)} km` : ''}`} sub={[fmtFull(r.date), r.minutes ? fmtDuration(Math.round(r.minutes)) : '', r.avgHr ? `${r.avgHr} bpm` : '', r.source === 'GPX' ? 'GPX' : ''].filter(Boolean).join(' · ')} value={r.km ? pace(r.minutes, r.km) : ''} onClick={() => ed.edit(r)} chevron />)}</div> : <div className="card"><Empty title="Nenhuma atividade" text="Registre corridas e caminhadas para acompanhar ritmo e distância." /></div>}
      </Section>
      <div className="notice small mt">
        <div><b>Strava e Apple Saúde.</b> A sincronização automática com o Strava exige um aplicativo registrado no Strava (Client ID e Secret) e um pequeno servidor para o login — fica para uma próxima etapa. Hoje você já pode exportar o GPX de uma atividade no Strava (no site: ⋯ → Exportar GPX) e importar aqui. O Apple Saúde não oferece acesso para aplicativos web.</div>
      </div>
      <RecordSheet open={ed.open} onClose={ed.close} collection="cardio" title={ed.rec ? 'Editar atividade' : 'Nova atividade'} fields={fields} initial={ed.rec} defaults={{ date: today(), kind: 'corrida' }} what="esta atividade"
        extra={(v) => (Number(v.km) > 0 && Number(v.minutes) > 0 ? <div className="card-flat small">Ritmo médio: <b>{pace(Number(v.minutes), Number(v.km))}</b> · velocidade {num(Number(v.km) / (Number(v.minutes) / 60), 1)} km/h</div> : null)} />
    </>
  );
}

/* ------------------------------ Biblioteca ------------------------------ */

function ExImg({ ex, frame = 0, thumb }: { ex: Ex; frame?: number; thumb?: boolean }) {
  const [err, setErr] = useState(false);
  const src = ex.img ? exerciseImg(ex.img, frame) : ex.imgUrl;
  if (!src || err) return <span className={thumb ? 'thumb' : 'ex-img'} style={{ display: 'grid', placeItems: 'center', color: 'var(--muted)' }}><Dumbbell size={thumb ? 16 : 28} /></span>;
  return <img className={thumb ? 'thumb' : 'ex-img'} src={src} alt={thumb ? '' : `${ex.name}${frame ? ' — fim do movimento' : ' — início do movimento'}`} loading="lazy" onError={() => setErr(true)} />;
}

function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (e: Ex) => void }) {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [g, setG] = useState('');
  useEffect(() => { if (open) { setQ(''); setG(''); } }, [open]);
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const list = all.filter((e) => (!g || e.group === g) && (!q || n(e.name + ' ' + e.muscles).includes(n(q))));
  return (
    <Sheet open={open} onClose={onClose} title="Escolher exercício">
      <div className="stack">
        <div className="row"><Search size={18} color="var(--muted)" /><input className="input grow" placeholder="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="chips-scroll"><Chips value={g} onChange={(v: string) => setG(v === g ? '' : v)} options={GROUPS.map((x) => ({ id: x, label: x }))} /></div>
        <div className="group">{list.map((e) => <Item key={e.id} icon={<ExImg ex={e} thumb />} iconClass="bare" title={e.name} sub={`${e.group} · ${e.equipment}`} onClick={() => { onPick(e); onClose(); }} />)}</div>
        {!list.length && <p className="small muted">Nada encontrado. Cadastre o exercício em Treinos → Exercícios.</p>}
      </div>
    </Sheet>
  );
}

function ExerciseDetail({ ex, sessions, onClose, onEdit }: { ex: Ex | null; sessions: Rec[]; onClose: () => void; onEdit?: (r: Rec) => void }) {
  if (!ex) return null;
  const hist = exerciseHistory(sessions, ex.id);
  const pr = personalRecords(sessions).get(ex.id);
  return (
    <Sheet open onClose={onClose} title={ex.name}>
      <div className="stack">
        {(ex.img || ex.imgUrl) && <div className={ex.img ? 'grid-2' : ''}><ExImg ex={ex} />{ex.img && <ExImg ex={ex} frame={1} />}</div>}
        <div className="kv small"><span>Grupo</span><span>{ex.group}</span><span>Músculos</span><span>{ex.muscles || '—'}</span><span>Equipamento</span><span>{ex.equipment || '—'}</span></div>
        {ex.how.length > 0 && <div><div className="strong small">Como fazer</div><ol className="small ink-2" style={{ paddingLeft: 20, margin: '6px 0 0', lineHeight: 1.55 }}>{ex.how.map((h, i) => <li key={i}>{h}</li>)}</ol></div>}
        {ex.tips && <div className="notice small">{ex.tips}</div>}
        {pr ? <div className="card-flat kv small"><span>Recorde</span><span>{num(pr.kg)} kg × {pr.reps} ({fmtShort(pr.date)})</span><span>1RM estimado</span><span>{num(pr.best1rm, 1)} kg</span><span>Treinos com ele</span><span>{hist.length}</span></div> : <p className="small muted">Você ainda não registrou este exercício.</p>}
        {hist.length > 1 && <LineSeries data={hist.map((h) => ({ data: fmtShort(h.date), carga: h.topKg }))} x="data" series={[{ key: 'carga', name: 'Maior carga (kg)' }]} height={160} />}
        {ex.img && <p className="xs muted">Imagens: free-exercise-db (domínio público).</p>}
        {ex.custom && onEdit && <button className="btn" onClick={() => onEdit(ex.rec!)}>Editar exercício</button>}
      </div>
    </Sheet>
  );
}

function Library({ sessions }: { sessions: Rec[] }) {
  const all = useExercises();
  const [q, setQ] = useState('');
  const [g, setG] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const ed = useEditor();
  const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const list = all.filter((e) => (!g || e.group === g) && (!q || n(e.name + ' ' + e.muscles + ' ' + e.equipment).includes(n(q))));
  const fields: FieldDef[] = [
    { key: 'name', label: 'Nome', type: 'text', required: true },
    { key: 'group', label: 'Grupo muscular', type: 'select', required: true, options: GROUPS.map((x) => ({ id: x, label: x })) },
    { key: 'muscles', label: 'Músculos trabalhados', type: 'text' },
    { key: 'equipment', label: 'Equipamento', type: 'text' },
    { key: 'how', label: 'Como fazer (um passo por linha)', type: 'textarea' },
    { key: 'tips', label: 'Dicas', type: 'textarea' },
    { key: 'imgUrl', label: 'Link de uma imagem (opcional)', type: 'url' },
  ];
  return (
    <>
      <div className="row section"><Search size={18} color="var(--muted)" /><input className="input grow" placeholder="Buscar por nome, músculo ou equipamento" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" onClick={ed.create}><Plus size={16} />Cadastrar</button></div>
      <div className="chips-scroll mt"><Chips value={g} onChange={(v: string) => setG(v === g ? '' : v)} options={GROUPS.map((x) => ({ id: x, label: x }))} /></div>
      <div className="ex-grid section" style={{ marginTop: 14 }}>
        {list.map((e) => (
          <button key={e.id} className="ex-card" onClick={() => setSel(e.id)}>
            <ExImg ex={e} />
            <span className="strong small">{e.name}</span>
            <span className="xs muted">{e.group}{e.custom ? ' · meu' : ''}</span>
          </button>
        ))}
      </div>
      {!list.length && <div className="card"><Empty title="Nenhum exercício encontrado" /></div>}
      <ExerciseDetail ex={all.find((x) => x.id === sel) || null} sessions={sessions} onClose={() => setSel(null)} onEdit={(r) => { setSel(null); ed.edit(r); }} />
      <RecordSheet open={ed.open} onClose={ed.close} collection="customExercises" title={ed.rec ? 'Editar exercício' : 'Novo exercício'} fields={fields} initial={ed.rec} defaults={{ group: 'Peito' }} what="este exercício" />
    </>
  );
}

