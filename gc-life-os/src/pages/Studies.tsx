import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Brain, CheckCircle2, Circle, CircleDot, Pause, Play, Plus, RotateCcw, Search, Timer } from 'lucide-react';
import { patch, put, putMany, useAll, useDoc, type Rec } from '../db/db';
import type { Settings } from '../types';
import { TRACK_TEMPLATES, SESSION_TYPES, REVIEW_STEPS } from '../content/study';
import { newSrs, nextIntervals, review, type Grade } from '../calc/srs';
import { addD, daysBetween, fmtDuration, fmtFull, fmtShort, lastNDays, today, weekRange } from '../lib/dates';
import { local } from '../lib/local';
import { norm, num, pct, sum } from '../lib/format';
import { Bar, Chips, confirmDialog, confirmRemove, Empty, Field, Item, PageHead, RecordSheet, Section, Sheet, Stat, toast, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries, LineSeries, RankBars } from '../ui/charts';

type Tab = 'geral' | 'sessoes' | 'conteudos' | 'revisao' | 'questoes' | 'simulados' | 'notas';
const TABS: [Tab, string][] = [['geral', 'Visão geral'], ['sessoes', 'Sessões'], ['conteudos', 'Conteúdos'], ['revisao', 'Revisão'], ['questoes', 'Questões'], ['simulados', 'Simulados'], ['notas', 'Anotações']];

function useStudy() {
  const tracks = useAll('studyTracks', (a, b) => a.createdAt - b.createdAt) || [];
  const subjects = useAll('subjects', (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name)) || [];
  const items = useAll('studyItems', (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt) || [];
  const sessions = useAll('studySessions', (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) || [];
  return { tracks, subjects, items, sessions };
}
type Study = ReturnType<typeof useStudy>;
const subjectOptions = (s: Study, trackId?: string) => s.subjects.filter((x) => !trackId || x.trackId === trackId).map((x) => ({ id: x.id, label: `${s.tracks.length > 1 && !trackId ? (s.tracks.find((t) => t.id === x.trackId)?.name.split(' ')[0] || '') + ' · ' : ''}${x.name}` }));
const subjName = (s: Study, id?: string) => s.subjects.find((x) => x.id === id)?.name || 'Sem matéria';

export default function Studies() {
  const st = useStudy();
  const [tab, setTab] = useState<Tab>(() => (local.get('studies.tab') as Tab) || 'geral');
  const [track, setTrack] = useState<string>(() => local.get('studies.track') || '');
  useEffect(() => { local.set('studies.tab', tab); }, [tab]);
  useEffect(() => { local.set('studies.track', track); }, [track]);
  const [trackEd, setTrackEd] = useState<Rec | 'new' | null>(null);
  const activeTracks = st.tracks.filter((t) => !t.archived);
  const tr = activeTracks.find((t) => t.id === track) ? track : '';

  return (
    <div className="page">
      <PageHead title="Estudos" back actions={<button className="btn btn-sm" onClick={() => setTrackEd('new')}><Plus size={15} />Trilha</button>} />
      {activeTracks.length === 0 ? <NoTracks onCustom={() => setTrackEd('new')} /> : (
        <>
          <div className="chips-scroll"><Chips value={tr} onChange={(v: string) => setTrack(v)} options={[{ id: '', label: 'Todas' }, ...activeTracks.map((t) => ({ id: t.id, label: t.name }))]} /></div>
          <div className="seg mt" style={{ width: '100%' }}>{TABS.map(([id, l]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}</div>
          {tab === 'geral' && <Overview st={st} track={tr} onEditTrack={setTrackEd} />}
          {tab === 'sessoes' && <Sessions st={st} track={tr} />}
          {tab === 'conteudos' && <Contents st={st} track={tr} />}
          {tab === 'revisao' && <Review st={st} track={tr} />}
          {tab === 'questoes' && <Questions st={st} track={tr} />}
          {tab === 'simulados' && <Simulados st={st} track={tr} />}
          {tab === 'notas' && <Notes st={st} track={tr} />}
        </>
      )}
      <TrackSheet track={trackEd} onClose={() => setTrackEd(null)} />
    </div>
  );
}

async function createFromTemplate(key: string) {
  const t = TRACK_TEMPLATES.find((x) => x.key === key)!;
  const tr = await put('studyTracks', { name: t.name, kind: t.kind, templateKey: t.key, note: t.note });
  await putMany('subjects', t.subjects.map((name, i) => ({ trackId: tr.id, name, order: i })));
  toast(`Trilha ${t.name} criada com ${t.subjects.length} matérias`);
}

function NoTracks({ onCustom }: { onCustom: () => void }) {
  return (
    <div className="stack section">
      <p className="ink-2">Comece criando suas trilhas. Os modelos trazem só a lista de matérias — conteúdos, metas e datas você define.</p>
      <div className="group">
        {TRACK_TEMPLATES.map((t) => <Item key={t.key} icon={<BookOpen size={16} />} title={t.name} sub={`${t.subjects.length} matérias · ${t.note}`} onClick={() => createFromTemplate(t.key)} right={<span className="link small">Criar</span>} />)}
      </div>
      <button className="btn" onClick={onCustom}><Plus size={16} />Trilha personalizada</button>
    </div>
  );
}

function TrackSheet({ track, onClose }: { track: Rec | 'new' | null; onClose: () => void }) {
  const fields: FieldDef[] = [
    { key: 'name', label: 'Nome', type: 'text', required: true, placeholder: 'Ex.: PMMG — Soldado' },
    { key: 'kind', label: 'Tipo', type: 'chips', options: [{ id: 'escola', label: 'Escola' }, { id: 'concurso', label: 'Concurso' }, { id: 'curso', label: 'Curso' }, { id: 'outro', label: 'Outro' }] },
    { key: 'examDate', label: 'Data da prova ou conclusão (se souber)', type: 'date' },
    { key: 'goalMinWeek', label: 'Meta semanal desta trilha (min)', type: 'number' },
    { key: 'link', label: 'Link do edital ou da escola', type: 'url' },
    { key: 'note', label: 'Observações', type: 'textarea' },
    { key: 'archived', label: 'Arquivada', type: 'switch' },
  ];
  return <RecordSheet open={!!track} onClose={onClose} collection="studyTracks" title={track === 'new' ? 'Nova trilha' : 'Editar trilha'} fields={fields} initial={track === 'new' ? null : track} defaults={{ kind: 'concurso' }} what="esta trilha" />;
}

/* ------------------------------ Visão geral ------------------------------ */

function Overview({ st, track, onEditTrack }: { st: Study; track: string; onEditTrack: (t: Rec) => void }) {
  const settings = useDoc<Settings>('settings');
  const cards = useAll('flashcards') || [];
  const sess = st.sessions.filter((s) => !track || s.trackId === track);
  const wk = weekRange(today());
  const weekMin = sum(sess.filter((s) => s.date >= wk.start && s.date <= wk.end).map((s) => Number(s.minutes) || 0));
  const todayMin = sum(sess.filter((s) => s.date === today()).map((s) => Number(s.minutes) || 0));
  const trackRec = st.tracks.find((t) => t.id === track);
  const goal = track ? Number(trackRec?.goalMinWeek) || 0 : Number(settings?.studyGoalMinWeek) || 0;
  const days = new Set(sess.map((s) => s.date));
  let streak = 0; for (let d = days.has(today()) ? today() : addD(today(), -1); days.has(d); d = addD(d, -1)) streak++;
  const dueCards = cards.filter((c) => (!track || c.trackId === track) && c.due <= today()).length;
  const dueItems = st.items.filter((i) => (!track || i.trackId === track) && i.nextReview && i.nextReview <= today()).length;
  const chart = lastNDays(14).map((d) => ({ dia: fmtShort(d), min: sum(sess.filter((s) => s.date === d).map((s) => Number(s.minutes) || 0)) }));
  const since = addD(today(), -29);
  const bySubj = new Map<string, number>();
  sess.filter((s) => s.date >= since).forEach((s) => bySubj.set(s.subjectId || '', (bySubj.get(s.subjectId || '') || 0) + (Number(s.minutes) || 0)));
  const outside = sess.filter((s) => Number(s.questions) > 0);
  const qTot = sum(outside.map((s) => Number(s.questions) || 0)), qOk = sum(outside.map((s) => Number(s.correct) || 0));
  const tracks = st.tracks.filter((t) => !t.archived && (!track || t.id === track));
  return (
    <>
      <div className="card section stack-sm">
        <div className="row-between"><span className="strong">Nesta semana</span><span className="tnum"><b>{fmtDuration(weekMin)}</b>{goal ? <span className="muted"> de {fmtDuration(goal)}</span> : null}</span></div>
        {goal ? <Bar value={weekMin / goal} /> : <p className="xs muted">{track ? 'Defina a meta semanal desta trilha em Editar trilha.' : 'Defina a meta semanal em Perfil → Metas do índice.'}</p>}
      </div>
      <div className="grid-3 mt">
        <div className="card card-tight"><Stat k="Hoje" n={fmtDuration(todayMin)} /></div>
        <div className="card card-tight"><Stat k="Sequência" n={`${streak} ${streak === 1 ? 'dia' : 'dias'}`} /></div>
        <div className="card card-tight"><Stat k="Para revisar" n={dueCards + dueItems} d={`${dueCards} cartões · ${dueItems} conteúdos`} /></div>
      </div>
      <Section title="Minutos por dia (14 dias)"><div className="card"><BarSeries data={chart} x="dia" series={[{ key: 'min', name: 'Minutos' }]} fmt={(v) => fmtDuration(v)} height={170} /></div></Section>
      {bySubj.size > 0 && <Section title="Tempo por matéria (30 dias)"><div className="card"><RankBars rows={[...bySubj.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, v]) => ({ label: subjName(st, id), value: v }))} fmt={(v) => fmtDuration(v)} /></div></Section>}
      {qTot > 0 && <p className="small muted mt">Questões registradas nas sessões: {num(qOk)} de {num(qTot)} certas ({pct(qOk / qTot)}).</p>}
      <Section title="Trilhas">
        <div className="stack">
          {tracks.map((t) => {
            const its = st.items.filter((i) => i.trackId === t.id);
            const done = its.filter((i) => i.status === 'concluido').length;
            const left = t.examDate ? daysBetween(today(), t.examDate) : null;
            return (
              <div key={t.id} className="card stack-sm">
                <div className="row-between"><span className="strong">{t.name}</span><button className="link small" onClick={() => onEditTrack(t)}>Editar</button></div>
                <span className="small muted">{st.subjects.filter((s) => s.trackId === t.id).length} matérias · {its.length ? `${done} de ${its.length} conteúdos concluídos` : 'cadastre os conteúdos na aba Conteúdos'}{left != null ? ` · ${left >= 0 ? `faltam ${left} dias` : 'data passada'} (${fmtFull(t.examDate)})` : ''}</span>
                {its.length > 0 && <Bar value={done / its.length} />}
                {t.note && <span className="xs muted">{t.note}</span>}
                {t.link && <a className="link small" href={t.link} target="_blank" rel="noreferrer">Abrir edital / site</a>}
              </div>
            );
          })}
        </div>
      </Section>
      {!track && st.tracks.filter((t) => !t.archived).length < TRACK_TEMPLATES.length && (
        <div className="row mt" style={{ flexWrap: 'wrap' }}>{TRACK_TEMPLATES.filter((tp) => !st.tracks.some((t) => t.templateKey === tp.key)).map((tp) => <button key={tp.key} className="btn btn-sm" onClick={() => createFromTemplate(tp.key)}><Plus size={14} />{tp.name}</button>)}</div>
      )}
    </>
  );
}

/* ------------------------------ Sessões e Pomodoro ------------------------------ */

interface Pomo { mode: 'foco' | 'pausa' | 'longa'; end: number | null; remaining: number; focus: number; brk: number; long: number; count: number; subjectId: string; startedAt: number | null }
const defPomo = (): Pomo => ({ mode: 'foco', end: null, remaining: 25 * 60, focus: 25, brk: 5, long: 15, count: 0, subjectId: '', startedAt: null });

function Pomodoro({ st, track }: { st: Study; track: string }) {
  const [p, setP] = useState<Pomo>(() => ({ ...defPomo(), ...(local.json<Partial<Pomo>>('pomo', {})) }));
  const [, tick] = useState(0);
  const save = (n: Pomo) => { setP(n); local.setJson('pomo', n); };
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t); }, []);
  const left = p.end ? Math.max(0, (p.end - Date.now()) / 1000) : p.remaining;
  const total = (p.mode === 'foco' ? p.focus : p.mode === 'pausa' ? p.brk : p.long) * 60;
  useEffect(() => {
    if (!p.end || left > 0) return;
    (async () => {
      const done = local.get('pomo.logged');
      if (done === String(p.end)) return;
      local.set('pomo.logged', String(p.end));
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ }
      if (p.mode === 'foco') {
        const subj = st.subjects.find((s) => s.id === p.subjectId);
        const rec = await put('studySessions', { date: today(), minutes: p.focus, type: 'teoria', subjectId: p.subjectId || null, trackId: subj?.trackId || track || null, source: 'pomodoro' });
        const count = p.count + 1;
        const mode = count % 4 === 0 ? 'longa' : 'pausa';
        save({ ...p, count, mode, end: null, remaining: (mode === 'longa' ? p.long : p.brk) * 60, startedAt: null });
        toast(`Foco concluído · ${p.focus} min registrados`, { label: 'Desfazer', run: () => patch('studySessions', rec.id, { deleted: 1, deletedAt: Date.now() }) });
      } else {
        save({ ...p, mode: 'foco', end: null, remaining: p.focus * 60, startedAt: null });
        toast('Pausa encerrada. Bora focar!');
      }
    })();
  }, [left <= 0, p.end]);
  const start = () => { if (!p.subjectId && p.mode === 'foco' && st.subjects.length) toast('Dica: escolha a matéria para o tempo ser contado nela'); save({ ...p, end: Date.now() + left * 1000, startedAt: p.startedAt || Date.now() }); };
  const pause = () => save({ ...p, end: null, remaining: left });
  const reset = (mode = p.mode) => save({ ...p, mode, end: null, remaining: (mode === 'foco' ? p.focus : mode === 'pausa' ? p.brk : p.long) * 60, startedAt: null });
  const stopEarly = async () => {
    const mins = Math.round((total - left) / 60);
    if (p.mode !== 'foco' || mins < 1) return reset();
    if (await confirmDialog({ title: `Registrar ${mins} min de foco?`, message: 'O ciclo foi interrompido antes do fim.', ok: 'Registrar' })) {
      const subj = st.subjects.find((s) => s.id === p.subjectId);
      await put('studySessions', { date: today(), minutes: mins, type: 'teoria', subjectId: p.subjectId || null, trackId: subj?.trackId || track || null, source: 'pomodoro' });
      toast(`${mins} min registrados`);
    }
    reset();
  };
  return (
    <div className="card stack">
      <div className="row-between"><span className="row strong" style={{ gap: 6 }}><Timer size={18} />Pomodoro</span><span className="small muted">{p.count} ciclos hoje</span></div>
      <div className="seg seg-block">{(['foco', 'pausa', 'longa'] as const).map((m) => <button key={m} aria-pressed={p.mode === m} onClick={() => !p.end && reset(m)}>{m === 'foco' ? `Foco ${p.focus}` : m === 'pausa' ? `Pausa ${p.brk}` : `Longa ${p.long}`}</button>)}</div>
      <div className="timer" aria-live="off">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(Math.floor(left % 60)).padStart(2, '0')}</div>
      <Bar value={1 - left / total} />
      <select className="select" aria-label="Matéria" value={p.subjectId} onChange={(e) => save({ ...p, subjectId: e.target.value })}><option value="">Sem matéria</option>{subjectOptions(st, track).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
      <div className="grid-3">
        {p.end ? <button className="btn" onClick={pause}><Pause size={16} />Pausar</button> : <button className="btn btn-primary" onClick={start}><Play size={16} />{left < total ? 'Continuar' : 'Iniciar'}</button>}
        <button className="btn" onClick={stopEarly} disabled={left >= total}>Encerrar</button>
        <button className="btn" onClick={() => reset()} aria-label="Reiniciar"><RotateCcw size={16} /></button>
      </div>
      <details className="small"><summary className="muted">Ajustar tempos</summary>
        <div className="form-row-3 mt">
          <Field label="Foco"><input className="input tnum" type="number" value={p.focus} onChange={(e) => { const v = Math.max(1, Number(e.target.value) || 25); save({ ...p, focus: v, ...(p.mode === 'foco' && !p.end ? { remaining: v * 60 } : {}) }); }} /></Field>
          <Field label="Pausa"><input className="input tnum" type="number" value={p.brk} onChange={(e) => save({ ...p, brk: Math.max(1, Number(e.target.value) || 5) })} /></Field>
          <Field label="Longa"><input className="input tnum" type="number" value={p.long} onChange={(e) => save({ ...p, long: Math.max(1, Number(e.target.value) || 15) })} /></Field>
        </div>
      </details>
      <p className="xs muted">Cada foco concluído vira uma sessão de estudo automaticamente.</p>
    </div>
  );
}

function Sessions({ st, track }: { st: Study; track: string }) {
  const ed = useEditor();
  const list = st.sessions.filter((s) => !track || s.trackId === track);
  const fields: FieldDef[] = [
    { key: 'date', label: 'Data', type: 'date', required: true },
    { key: 'subjectId', label: 'Matéria', type: 'select', options: subjectOptions(st, track) },
    { key: 'minutes', label: 'Minutos estudados', type: 'number', required: true },
    { key: 'type', label: 'Tipo', type: 'chips', options: SESSION_TYPES.map((t) => ({ id: t.id, label: t.label })) },
    { key: 'topic', label: 'Assunto', type: 'text' },
    { key: 'questions', label: 'Questões feitas (opcional)', type: 'number' },
    { key: 'correct', label: 'Questões certas', type: 'number' },
    { key: 'notes', label: 'Observações', type: 'textarea' },
  ];
  const dates = [...new Set(list.map((s) => s.date))].slice(0, 30);
  return (
    <div className="cols section">
      <Pomodoro st={st} track={track} />
      <div>
        <div className="section-h"><h2>Sessões</h2><button className="btn btn-sm" onClick={ed.create}><Plus size={14} />Registrar</button></div>
        {dates.length ? dates.map((d) => (
          <div key={d} className="mt">
            <div className="row-between small muted" style={{ marginBottom: 6 }}><span>{fmtFull(d)}</span><span className="tnum">{fmtDuration(sum(list.filter((s) => s.date === d).map((s) => Number(s.minutes) || 0)))}</span></div>
            <div className="group">{list.filter((s) => s.date === d).map((s) => <Item key={s.id} title={subjName(st, s.subjectId)} sub={[SESSION_TYPES.find((t) => t.id === s.type)?.label, s.topic, s.questions ? `${s.correct ?? 0}/${s.questions} questões` : '', s.source === 'pomodoro' ? 'Pomodoro' : ''].filter(Boolean).join(' · ')} value={fmtDuration(Number(s.minutes) || 0)} onClick={() => ed.edit(s)} chevron />)}</div>
          </div>
        )) : <div className="card mt"><Empty title="Nenhuma sessão" text="Use o Pomodoro ou registre o tempo estudado." /></div>}
      </div>
      <RecordSheet open={ed.open} onClose={ed.close} collection="studySessions" title={ed.rec ? 'Editar sessão' : 'Registrar sessão'} fields={fields} initial={ed.rec} defaults={{ date: today(), type: 'teoria', trackId: track || null }}
        what="esta sessão" onSaved={(r) => { const s = st.subjects.find((x) => x.id === r.subjectId); if (s && r.trackId !== s.trackId) patch('studySessions', r.id, { trackId: s.trackId }); }} />
    </div>
  );
}

/* ------------------------------ Conteúdos ------------------------------ */

const STATUS = { pendente: { label: 'A estudar', Icon: Circle }, estudando: { label: 'Estudando', Icon: CircleDot }, concluido: { label: 'Concluído', Icon: CheckCircle2 } } as const;
type Status = keyof typeof STATUS;
const nextStatus = (s: Status): Status => (s === 'pendente' ? 'estudando' : s === 'estudando' ? 'concluido' : 'pendente');

async function setItemStatus(it: Rec, status: Status) {
  const ch: Partial<Rec> = { status };
  if (status === 'concluido') Object.assign(ch, { studiedAt: today(), reviewStep: 0, nextReview: addD(today(), REVIEW_STEPS[0]) });
  if (status === 'pendente') Object.assign(ch, { studiedAt: null, reviewStep: null, nextReview: null });
  await patch('studyItems', it.id, ch);
}

function Contents({ st, track }: { st: Study; track: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [subjEd, setSubjEd] = useState<Rec | 'new' | null>(null);
  const [bulk, setBulk] = useState<Rec | null>(null);
  const [itemEd, setItemEd] = useState<Rec | null>(null);
  const subs = st.subjects.filter((s) => !track || s.trackId === track);
  const trackName = (id: string) => st.tracks.find((t) => t.id === id)?.name || '';
  return (
    <>
      <div className="row-between section"><span className="small muted">Toque no círculo para mudar o status. Ao concluir, as revisões são agendadas em {REVIEW_STEPS.join(', ')} dias.</span></div>
      <div className="stack mt">
        {subs.map((s) => {
          const its = st.items.filter((i) => i.subjectId === s.id);
          const done = its.filter((i) => i.status === 'concluido').length;
          const isOpen = open === s.id;
          return (
            <div key={s.id} className="card stack-sm">
              <button className="row-between" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left', width: '100%' }} onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen}>
                <span><span className="strong">{s.name}</span>{!track && st.tracks.length > 1 && <span className="xs muted" style={{ display: 'block' }}>{trackName(s.trackId)}</span>}</span>
                <span className="small muted tnum">{its.length ? `${done}/${its.length}` : 'sem conteúdos'}</span>
              </button>
              {its.length > 0 && <Bar value={done / its.length} />}
              {isOpen && (
                <div className="stack-sm">
                  {its.map((it) => {
                    const S = STATUS[(it.status || 'pendente') as Status];
                    return (
                      <div key={it.id} className="row" style={{ gap: 8 }}>
                        <button className={`icon-btn status-${it.status || 'pendente'}`} aria-label={`${it.name}: ${S.label}. Mudar status`} onClick={() => setItemStatus(it, nextStatus((it.status || 'pendente') as Status))}><S.Icon size={20} /></button>
                        <button className="grow" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer', minWidth: 0 }} onClick={() => setItemEd(it)}>
                          <span className="small" style={{ display: 'block' }}>{it.name}</span>
                          <span className="xs muted">{S.label}{it.nextReview ? ` · revisão ${it.nextReview <= today() ? 'pendente' : 'em ' + fmtShort(it.nextReview)}` : it.status === 'concluido' && it.studiedAt ? ' · revisões concluídas' : ''}</span>
                        </button>
                      </div>
                    );
                  })}
                  <div className="row" style={{ flexWrap: 'wrap' }}>
                    <button className="btn btn-sm" onClick={() => setBulk(s)}><Plus size={14} />Conteúdos</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setSubjEd(s)}>Editar matéria</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!subs.length && <div className="card"><Empty title="Nenhuma matéria" /></div>}
        <button className="btn" onClick={() => setSubjEd('new')}><Plus size={16} />Nova matéria</button>
      </div>
      <RecordSheet open={!!subjEd} onClose={() => setSubjEd(null)} collection="subjects" title={subjEd === 'new' ? 'Nova matéria' : 'Editar matéria'} initial={subjEd === 'new' ? null : subjEd}
        fields={[{ key: 'name', label: 'Nome', type: 'text', required: true }, { key: 'trackId', label: 'Trilha', type: 'select', required: true, options: st.tracks.map((t) => ({ id: t.id, label: t.name })) }, { key: 'weight', label: 'Peso no edital (opcional)', type: 'number' }, { key: 'notes', label: 'Observações', type: 'textarea' }]}
        defaults={{ trackId: track || st.tracks[0]?.id }} what="esta matéria" />
      <BulkItems subject={bulk} onClose={() => setBulk(null)} />
      <RecordSheet open={!!itemEd} onClose={() => setItemEd(null)} collection="studyItems" title="Conteúdo" initial={itemEd}
        fields={[{ key: 'name', label: 'Conteúdo', type: 'text', required: true }, { key: 'status', label: 'Status', type: 'chips', options: (Object.keys(STATUS) as Status[]).map((k) => ({ id: k, label: STATUS[k].label })) }, { key: 'studiedAt', label: 'Estudado em', type: 'date' }, { key: 'nextReview', label: 'Próxima revisão', type: 'date' }, { key: 'notes', label: 'Anotações', type: 'textarea' }]}
        what="este conteúdo" />
    </>
  );
}

function BulkItems({ subject, onClose }: { subject: Rec | null; onClose: () => void }) {
  const [text, setText] = useState('');
  useEffect(() => { setText(''); }, [subject]);
  const lines = text.split('\n').map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean);
  return (
    <Sheet open={!!subject} onClose={onClose} title={`Conteúdos · ${subject?.name || ''}`} action={<button className="btn btn-primary btn-sm" disabled={!lines.length} onClick={async () => { await putMany('studyItems', lines.map((name, i) => ({ name, subjectId: subject!.id, trackId: subject!.trackId, status: 'pendente', order: Date.now() + i }))); toast(`${lines.length} conteúdos adicionados`); onClose(); }}>Adicionar {lines.length || ''}</button>}>
      <Field label="Um conteúdo por linha" hint="Cole a lista do edital ou os módulos do CESEC. Marcadores e números no início são removidos."><textarea className="textarea" style={{ minHeight: 220 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Concordância verbal\nCrase\nInterpretação de texto'} /></Field>
    </Sheet>
  );
}

/* ------------------------------ Revisão ------------------------------ */

function Review({ st, track }: { st: Study; track: string }) {
  const cards = useAll('flashcards') || [];
  const mine = cards.filter((c) => !track || c.trackId === track);
  const due = mine.filter((c) => c.due <= today());
  const dueItems = st.items.filter((i) => (!track || i.trackId === track) && i.nextReview && i.nextReview <= today()).sort((a, b) => a.nextReview.localeCompare(b.nextReview));
  const [drill, setDrill] = useState(false);
  const [subj, setSubj] = useState('');
  const ed = useEditor();
  const [listSubj, setListSubj] = useState('');
  const advance = async (it: Rec) => {
    const step = (Number(it.reviewStep) || 0) + 1;
    await patch('studyItems', it.id, { reviewStep: step, lastReview: today(), nextReview: step < REVIEW_STEPS.length ? addD(today(), REVIEW_STEPS[step] - REVIEW_STEPS[step - 1]) : null });
    toast(step < REVIEW_STEPS.length ? 'Revisão feita · próxima agendada' : 'Ciclo de revisões concluído');
  };
  const fields: FieldDef[] = [
    { key: 'subjectId', label: 'Matéria', type: 'select', required: true, options: subjectOptions(st, track) },
    { key: 'front', label: 'Frente (pergunta)', type: 'textarea', required: true },
    { key: 'back', label: 'Verso (resposta)', type: 'textarea', required: true },
  ];
  const queue = due.filter((c) => !subj || c.subjectId === subj);
  return (
    <>
      <Section title={`Conteúdos para revisar (${dueItems.length})`}>
        {dueItems.length ? <div className="group">{dueItems.map((it) => <Item key={it.id} title={it.name} sub={`${subjName(st, it.subjectId)} · ${it.nextReview < today() ? `atrasada desde ${fmtShort(it.nextReview)}` : 'hoje'} · revisão ${(Number(it.reviewStep) || 0) + 1} de ${REVIEW_STEPS.length}`}
          right={<span className="row" style={{ gap: 6 }}><button className="btn btn-sm" onClick={() => patch('studyItems', it.id, { nextReview: addD(today(), 1) })}>Amanhã</button><button className="btn btn-sm btn-primary" onClick={() => advance(it)}>Revisei</button></span>} />)}</div>
          : <p className="small muted">Nenhuma revisão de conteúdo pendente. Elas aparecem quando você marca um conteúdo como concluído.</p>}
      </Section>
      <Section title="Flashcards" action={<button className="link" onClick={ed.create}>Novo cartão</button>}>
        <div className="card stack-sm">
          <div className="row-between"><span><b className="tnum">{due.length}</b> para hoje · {mine.length} no total</span><Brain size={18} color="var(--muted)" /></div>
          <select className="select" aria-label="Filtrar matéria" value={subj} onChange={(e) => setSubj(e.target.value)}><option value="">Todas as matérias</option>{subjectOptions(st, track).map((o) => <option key={o.id} value={o.id}>{o.label} ({due.filter((c) => c.subjectId === o.id).length})</option>)}</select>
          <button className="btn btn-primary" disabled={!queue.length} onClick={() => setDrill(true)}>{queue.length ? `Revisar ${queue.length} cartões` : 'Nada para revisar hoje'}</button>
        </div>
      </Section>
      {mine.length > 0 && (
        <Section title="Meus cartões">
          <select className="select" aria-label="Matéria dos cartões" value={listSubj} onChange={(e) => setListSubj(e.target.value)}><option value="">Todas as matérias</option>{subjectOptions(st, track).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          <div className="group mt">{mine.filter((c) => !listSubj || c.subjectId === listSubj).slice(0, 100).map((c) => <Item key={c.id} title={c.front} sub={`${subjName(st, c.subjectId)} · ${c.due <= today() ? 'para hoje' : 'próxima ' + fmtShort(c.due)}${c.lapses ? ` · ${c.lapses} erros` : ''}`} onClick={() => ed.edit(c)} chevron />)}</div>
        </Section>
      )}
      <RecordSheet open={ed.open} onClose={ed.close} collection="flashcards" title={ed.rec ? 'Editar cartão' : 'Novo cartão'} fields={fields} initial={ed.rec} defaults={{ subjectId: subj || listSubj || subjectOptions(st, track)[0]?.id, ...newSrs() }} what="este cartão"
        onSaved={(r) => { const s = st.subjects.find((x) => x.id === r.subjectId); if (s && r.trackId !== s.trackId) patch('flashcards', r.id, { trackId: s.trackId }); }} />
      <Drill open={drill} cards={queue} onClose={() => setDrill(false)} subjName={(id) => subjName(st, id)} />
    </>
  );
}

function Drill({ open, cards, onClose, subjName }: { open: boolean; cards: Rec[]; onClose: () => void; subjName: (id: string) => string }) {
  const [queue, setQueue] = useState<Rec[]>([]);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  useEffect(() => { if (open) { setQueue([...cards].sort(() => Math.random() - 0.5)); setShown(false); setDone(0); } }, [open]);
  const c = queue[0];
  const grade = async (g: Grade) => {
    const s = review({ ease: c.ease ?? 2.5, interval: c.interval ?? 0, reps: c.reps ?? 0, lapses: c.lapses ?? 0, due: c.due }, g);
    await patch('flashcards', c.id, { ...s, lastReview: today() });
    setDone((d) => d + 1);
    setShown(false);
    setQueue((q) => (g === 'errei' ? [...q.slice(1), { ...c, ...s }] : q.slice(1)));
  };
  const labels: Record<Grade, string> = { errei: 'Errei', dificil: 'Difícil', bom: 'Bom', facil: 'Fácil' };
  const days = (n: number) => (n <= 1 ? (n === 1 ? '1 dia' : 'hoje') : `${n} dias`);
  return (
    <Sheet open={open} onClose={onClose} title={c ? `${done + 1} de ${done + queue.length}` : 'Revisão'}>
      {c ? (
        <div className="stack">
          <span className="small muted">{subjName(c.subjectId)}</span>
          <button className="card flash" onClick={() => setShown(true)} aria-label={shown ? 'Resposta' : 'Mostrar resposta'}>{shown ? c.back : c.front}</button>
          {!shown ? <button className="btn btn-primary btn-block" onClick={() => setShown(true)}>Mostrar resposta</button> : (
            <div className="grid-2">{nextIntervals({ ease: c.ease ?? 2.5, interval: c.interval ?? 0, reps: c.reps ?? 0, lapses: c.lapses ?? 0, due: c.due }).map(({ g, days: d }) => <button key={g} className={`btn ${g === 'errei' ? 'btn-danger' : g === 'bom' ? 'btn-primary' : ''}`} style={{ flexDirection: 'column', height: 58, gap: 0 }} onClick={() => grade(g)}>{labels[g]}<span className="xs" style={{ opacity: .75 }}>{g === 'errei' ? 'de novo' : days(d)}</span></button>)}</div>
          )}
        </div>
      ) : <Empty title="Revisão concluída" text={`${done} cartões revisados. Volte amanhã para os próximos.`} action={<button className="btn btn-primary btn-sm" onClick={onClose}>Fechar</button>} />}
    </Sheet>
  );
}

/* ------------------------------ Questões ------------------------------ */

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function Questions({ st, track }: { st: Study; track: string }) {
  const questions = useAll('questions') || [];
  const attempts = useAll('questionAttempts') || [];
  const mine = questions.filter((q) => !track || q.trackId === track);
  const [subj, setSubj] = useState('');
  const [q, setQ] = useState('');
  const [practice, setPractice] = useState(false);
  const [edit, setEdit] = useState<Rec | 'new' | null>(null);
  const filtered = mine.filter((x) => (!subj || x.subjectId === subj) && (!q || norm(x.statement + ' ' + (x.source || '')).includes(norm(q))));
  const byQ = useMemo(() => { const m = new Map<string, Rec[]>(); attempts.forEach((a) => m.set(a.questionId, [...(m.get(a.questionId) || []), a])); return m; }, [attempts]);
  const ids = new Set(mine.map((x) => x.id));
  const myAtt = attempts.filter((a) => ids.has(a.questionId));
  const acc = new Map<string, { ok: number; tot: number }>();
  myAtt.forEach((a) => { const k = a.subjectId || ''; const v = acc.get(k) || { ok: 0, tot: 0 }; v.tot++; if (a.correct) v.ok++; acc.set(k, v); });
  return (
    <>
      <div className="grid-3 section">
        <div className="card card-tight"><Stat k="No banco" n={mine.length} /></div>
        <div className="card card-tight"><Stat k="Respondidas" n={myAtt.length} /></div>
        <div className="card card-tight"><Stat k="Acerto" n={myAtt.length ? pct(myAtt.filter((a) => a.correct).length / myAtt.length) : '—'} /></div>
      </div>
      <div className="grid-2 mt">
        <button className="btn btn-primary" disabled={!filtered.length} onClick={() => setPractice(true)}><Play size={16} />Resolver {subj ? 'desta matéria' : ''}</button>
        <button className="btn" onClick={() => setEdit('new')}><Plus size={16} />Nova questão</button>
      </div>
      {acc.size > 0 && <Section title="Acerto por matéria"><div className="card"><RankBars rows={[...acc.entries()].map(([id, v]) => ({ label: subjName(st, id), value: v.ok / v.tot, sub: `${v.ok}/${v.tot}` }))} fmt={(v) => pct(v)} max={1} /></div></Section>}
      <Section title="Banco de questões">
        <div className="row"><Search size={18} color="var(--muted)" /><input className="input grow" placeholder="Buscar no enunciado ou fonte" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select mt" aria-label="Matéria" value={subj} onChange={(e) => setSubj(e.target.value)}><option value="">Todas as matérias</option>{subjectOptions(st, track).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        {filtered.length ? <div className="group mt">{filtered.slice(0, 100).map((x) => { const at = byQ.get(x.id) || []; const last = at.sort((a, b) => b.createdAt - a.createdAt)[0]; return <Item key={x.id} title={<span className="clamp-2">{x.statement}</span>} sub={[subjName(st, x.subjectId), x.source, at.length ? `${at.filter((a) => a.correct).length}/${at.length} acertos` : 'nunca respondida', last ? (last.correct ? 'última: certa' : 'última: errada') : ''].filter(Boolean).join(' · ')} onClick={() => setEdit(x)} chevron />; })}</div>
          : <div className="card mt"><Empty title="Nenhuma questão" text="Cadastre questões de provas anteriores com gabarito e explicação para treinar aqui." /></div>}
      </Section>
      <QuestionSheet q={edit} st={st} track={track} subj={subj} onClose={() => setEdit(null)} />
      <Practice open={practice} questions={filtered} byQ={byQ} onClose={() => setPractice(false)} subjName={(id) => subjName(st, id)} />
    </>
  );
}

function QuestionSheet({ q, st, track, subj, onClose }: { q: Rec | 'new' | null; st: Study; track: string; subj: string; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  useEffect(() => { if (q) setD(q === 'new' ? { subjectId: subj || subjectOptions(st, track)[0]?.id || '', statement: '', options: ['', '', '', '', ''], answer: null, answerText: '', explanation: '', source: '', open: false } : { options: ['', '', '', '', ''], ...q }); }, [q]);
  if (!q || !d) return null;
  const save = async () => {
    if (!d.statement.trim()) return toast('Escreva o enunciado');
    const opts = d.open ? [] : d.options.map((o: string) => o.trim());
    const filled = opts.filter(Boolean).length;
    if (!d.open && filled < 2) return toast('Preencha ao menos duas alternativas');
    if (!d.open && (d.answer == null || !opts[d.answer])) return toast('Marque a alternativa correta');
    const s = st.subjects.find((x) => x.id === d.subjectId);
    await put('questions', { ...d, options: opts, trackId: s?.trackId || track || null });
    toast('Questão salva'); onClose();
  };
  return (
    <Sheet open onClose={onClose} title={q === 'new' ? 'Nova questão' : 'Editar questão'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>} wide>
      <div className="form">
        <Field label="Matéria"><select className="select" value={d.subjectId} onChange={(e) => setD({ ...d, subjectId: e.target.value })}>{subjectOptions(st, track).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>
        <Field label="Enunciado"><textarea className="textarea" style={{ minHeight: 120 }} value={d.statement} onChange={(e) => setD({ ...d, statement: e.target.value })} /></Field>
        <div className="seg seg-block"><button aria-pressed={!d.open} onClick={() => setD({ ...d, open: false })}>Múltipla escolha</button><button aria-pressed={!!d.open} onClick={() => setD({ ...d, open: true })}>Certo/errado ou aberta</button></div>
        {!d.open ? (
          <div className="field"><span>Alternativas (marque a correta)</span>
            {d.options.map((o: string, i: number) => (
              <div key={i} className="row" style={{ gap: 8 }}>
                <button className={`set-check ${d.answer === i ? 'on' : ''}`} style={{ width: 40, height: 40 }} aria-label={`Alternativa ${LETTERS[i]} é a correta`} aria-pressed={d.answer === i} onClick={() => setD({ ...d, answer: i })}>{LETTERS[i]}</button>
                <input className="input grow" value={o} onChange={(e) => setD({ ...d, options: d.options.map((x: string, j: number) => (j === i ? e.target.value : x)) })} placeholder={`Alternativa ${LETTERS[i]}`} />
              </div>
            ))}
          </div>
        ) : <Field label="Resposta / gabarito"><textarea className="textarea" value={d.answerText} onChange={(e) => setD({ ...d, answerText: e.target.value })} placeholder="Ex.: Certo — porque…" /></Field>}
        <Field label="Explicação (opcional)"><textarea className="textarea" value={d.explanation} onChange={(e) => setD({ ...d, explanation: e.target.value })} /></Field>
        <Field label="Fonte" hint="Banca, órgão e ano. Ex.: PMMG 2023"><input className="input" value={d.source} onChange={(e) => setD({ ...d, source: e.target.value })} /></Field>
        {q !== 'new' && <button className="btn btn-danger" onClick={async () => { if (await confirmRemove('questions', q, 'esta questão')) onClose(); }}>Excluir questão</button>}
      </div>
    </Sheet>
  );
}

function Practice({ open, questions, byQ, onClose, subjName }: { open: boolean; questions: Rec[]; byQ: Map<string, Rec[]>; onClose: () => void; subjName: (id: string) => string }) {
  const [order, setOrder] = useState<Rec[]>([]);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ ok: 0, tot: 0 });
  useEffect(() => {
    if (!open) return;
    // Primeiro as nunca respondidas, depois as que você errou por último, depois o resto.
    const rank = (x: Rec) => { const at = (byQ.get(x.id) || []).sort((a, b) => b.createdAt - a.createdAt); return at.length === 0 ? 0 : at[0].correct ? 2 : 1; };
    setOrder([...questions].sort((a, b) => rank(a) - rank(b) || Math.random() - 0.5).slice(0, 30));
    setI(0); setChosen(null); setRevealed(false); setScore({ ok: 0, tot: 0 });
  }, [open]);
  const q = order[i];
  const record = async (correct: boolean, ch: number | null) => {
    await put('questionAttempts', { questionId: q.id, subjectId: q.subjectId, date: today(), correct, chosen: ch });
    setScore((s) => ({ ok: s.ok + (correct ? 1 : 0), tot: s.tot + 1 }));
    setRevealed(true);
  };
  const next = () => { setI(i + 1); setChosen(null); setRevealed(false); };
  return (
    <Sheet open={open} onClose={onClose} title={q ? `Questão ${i + 1} de ${order.length}` : 'Resultado'} wide>
      {q ? (
        <div className="stack">
          <span className="small muted">{subjName(q.subjectId)}{q.source ? ` · ${q.source}` : ''}</span>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.5 }}>{q.statement}</p>
          {q.options?.length ? (
            <div className="stack-sm">
              {q.options.map((o: string, k: number) => o && (
                <button key={k} className={`option ${revealed && k === q.answer ? 'right' : ''} ${revealed && chosen === k && k !== q.answer ? 'wrong' : ''} ${!revealed && chosen === k ? 'sel' : ''}`} disabled={revealed} onClick={() => setChosen(k)}>
                  <b>{LETTERS[k]}</b><span>{o}</span>
                </button>
              ))}
              {!revealed && <button className="btn btn-primary" disabled={chosen == null} onClick={() => record(chosen === q.answer, chosen)}>Responder</button>}
            </div>
          ) : !revealed ? <button className="btn btn-primary" onClick={() => setRevealed(true)}>Ver gabarito</button> : null}
          {revealed && (
            <div className="stack-sm">
              {q.options?.length ? <div className={`notice ${chosen === q.answer ? 'pos' : 'neg'}`}>{chosen === q.answer ? 'Você acertou.' : `Resposta correta: ${LETTERS[q.answer]}.`}</div> : <div className="notice">{q.answerText || 'Sem gabarito cadastrado.'}</div>}
              {q.explanation && <div className="card-flat small" style={{ whiteSpace: 'pre-wrap' }}>{q.explanation}</div>}
              {!q.options?.length && score.tot === i ? <div className="grid-2"><button className="btn btn-danger" onClick={async () => { await record(false, null); next(); }}>Errei</button><button className="btn btn-primary" onClick={async () => { await record(true, null); next(); }}>Acertei</button></div>
                : <button className="btn btn-primary" onClick={next}>{i + 1 < order.length ? 'Próxima' : 'Ver resultado'}</button>}
            </div>
          )}
        </div>
      ) : <Empty title={`${score.ok} de ${score.tot} certas`} text={score.tot ? `Aproveitamento de ${pct(score.ok / score.tot)} nesta rodada.` : 'Nenhuma questão respondida.'} action={<button className="btn btn-primary btn-sm" onClick={onClose}>Fechar</button>} />}
    </Sheet>
  );
}

/* ------------------------------ Simulados ------------------------------ */

function Simulados({ st, track }: { st: Study; track: string }) {
  const sims = (useAll('simulados', (a, b) => a.date.localeCompare(b.date)) || []).filter((s) => !track || s.trackId === track);
  const [edit, setEdit] = useState<Rec | 'new' | null>(null);
  const [d, setD] = useState<any>(null);
  useEffect(() => { if (edit) setD(edit === 'new' ? { date: today(), trackId: track || st.tracks[0]?.id, name: '', total: null, correct: null, minutes: null, bySubject: [], notes: '' } : JSON.parse(JSON.stringify(edit))); }, [edit]);
  const save = async () => {
    if (!d.name?.trim() || !Number(d.total)) return toast('Informe nome e total de questões');
    if (Number(d.correct) > Number(d.total)) return toast('Acertos maiores que o total');
    await put('simulados', d); toast('Simulado salvo'); setEdit(null);
  };
  const bySubjSum = d ? { tot: sum((d.bySubject || []).map((b: any) => Number(b.total) || 0)), ok: sum((d.bySubject || []).map((b: any) => Number(b.correct) || 0)) } : null;
  return (
    <>
      <div className="row-between section"><span className="small muted">{sims.length} simulados registrados</span><button className="btn btn-sm" onClick={() => setEdit('new')}><Plus size={14} />Registrar</button></div>
      {sims.length > 1 && <Section title="Aproveitamento"><div className="card"><LineSeries data={sims.map((s) => ({ data: fmtShort(s.date), acerto: Math.round((s.correct / s.total) * 1000) / 10 }))} x="data" series={[{ key: 'acerto', name: '% de acerto' }]} fmt={(v) => `${num(v, 1)}%`} domain={[0, 100]} height={180} /></div></Section>}
      {sims.length ? <div className="group mt">{[...sims].reverse().map((s) => <Item key={s.id} title={s.name} sub={[fmtFull(s.date), `${s.correct}/${s.total} certas`, s.minutes ? fmtDuration(s.minutes) : ''].filter(Boolean).join(' · ')} value={pct(s.correct / s.total)} onClick={() => setEdit(s)} chevron />)}</div>
        : <div className="card mt"><Empty title="Nenhum simulado" text="Registre os simulados que você fizer para acompanhar a evolução por matéria." /></div>}
      <Sheet open={!!edit && !!d} onClose={() => setEdit(null)} title={edit === 'new' ? 'Registrar simulado' : 'Simulado'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>} wide>
        {d && (
          <div className="form">
            <div className="form-row"><Field label="Nome"><input className="input" value={d.name} placeholder="Ex.: Simulado PMMG #1" onChange={(e) => setD({ ...d, name: e.target.value })} /></Field><Field label="Data"><input className="input" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field></div>
            <Field label="Trilha"><select className="select" value={d.trackId || ''} onChange={(e) => setD({ ...d, trackId: e.target.value })}>{st.tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
            <div className="form-row-3">
              <Field label="Questões"><input className="input tnum" type="number" value={d.total ?? ''} onChange={(e) => setD({ ...d, total: Number(e.target.value) || null })} /></Field>
              <Field label="Acertos"><input className="input tnum" type="number" value={d.correct ?? ''} onChange={(e) => setD({ ...d, correct: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
              <Field label="Tempo (min)"><input className="input tnum" type="number" value={d.minutes ?? ''} onChange={(e) => setD({ ...d, minutes: Number(e.target.value) || null })} /></Field>
            </div>
            <div className="field"><span>Por matéria (opcional)</span>
              {(d.bySubject || []).map((b: any, i: number) => (
                <div key={i} className="row" style={{ gap: 6 }}>
                  <select className="select grow" value={b.subjectId} onChange={(e) => setD({ ...d, bySubject: d.bySubject.map((x: any, j: number) => (j === i ? { ...x, subjectId: e.target.value } : x)) })}>{subjectOptions(st, d.trackId).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
                  <input className="input tnum" style={{ width: 64 }} type="number" aria-label="Acertos" placeholder="ok" value={b.correct ?? ''} onChange={(e) => setD({ ...d, bySubject: d.bySubject.map((x: any, j: number) => (j === i ? { ...x, correct: Number(e.target.value) } : x)) })} />
                  <input className="input tnum" style={{ width: 64 }} type="number" aria-label="Total" placeholder="de" value={b.total ?? ''} onChange={(e) => setD({ ...d, bySubject: d.bySubject.map((x: any, j: number) => (j === i ? { ...x, total: Number(e.target.value) } : x)) })} />
                </div>
              ))}
              <button className="btn btn-sm" onClick={() => setD({ ...d, bySubject: [...(d.bySubject || []), { subjectId: subjectOptions(st, d.trackId)[0]?.id, correct: null, total: null }] })}><Plus size={14} />Matéria</button>
              {bySubjSum && bySubjSum.tot > 0 && <em className="hint" style={{ fontStyle: 'normal' }}>Soma por matéria: {bySubjSum.ok}/{bySubjSum.tot}{d.total && bySubjSum.tot !== Number(d.total) ? ' — diferente do total informado' : ''}</em>}
            </div>
            {(d.bySubject || []).some((b: any) => b.total) && <RankBars rows={d.bySubject.filter((b: any) => b.total).map((b: any) => ({ label: subjName(st, b.subjectId), value: (b.correct || 0) / b.total, sub: `${b.correct || 0}/${b.total}` }))} fmt={(v) => pct(v)} max={1} />}
            <Field label="Observações"><textarea className="textarea" value={d.notes || ''} onChange={(e) => setD({ ...d, notes: e.target.value })} /></Field>
            {edit !== 'new' && edit && <button className="btn btn-danger" onClick={async () => { if (await confirmRemove('simulados', edit as Rec, 'este simulado')) setEdit(null); }}>Excluir simulado</button>}
          </div>
        )}
      </Sheet>
    </>
  );
}

/* ------------------------------ Anotações ------------------------------ */

function Notes({ st, track }: { st: Study; track: string }) {
  const notes = (useAll('studyNotes', (a, b) => b.updatedAt - a.updatedAt) || []).filter((n) => !track || n.trackId === track);
  const [q, setQ] = useState('');
  const ed = useEditor();
  const list = notes.filter((n) => !q || norm(`${n.title} ${n.body}`).includes(norm(q)));
  return (
    <>
      <div className="row section"><Search size={18} color="var(--muted)" /><input className="input grow" placeholder="Buscar nas anotações" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn" onClick={ed.create}><Plus size={16} />Nova</button></div>
      {list.length ? <div className="group mt">{list.map((n) => <Item key={n.id} title={n.title} sub={`${subjName(st, n.subjectId)} · ${fmtShort(new Date(n.updatedAt).toISOString().slice(0, 10))} · ${String(n.body || '').slice(0, 80)}`} onClick={() => ed.edit(n)} chevron />)}</div> : <div className="card mt"><Empty title="Nenhuma anotação" text="Resumos, macetes e mapas mentais em texto ficam aqui." /></div>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="studyNotes" title={ed.rec ? 'Anotação' : 'Nova anotação'} initial={ed.rec} defaults={{ subjectId: subjectOptions(st, track)[0]?.id }} what="esta anotação"
        fields={[{ key: 'title', label: 'Título', type: 'text', required: true }, { key: 'subjectId', label: 'Matéria', type: 'select', options: subjectOptions(st, track) }, { key: 'body', label: 'Texto', type: 'textarea' }]}
        onSaved={(r) => { const s = st.subjects.find((x) => x.id === r.subjectId); if (s && r.trackId !== s.trackId) patch('studyNotes', r.id, { trackId: s.trackId }); }} />
    </>
  );
}
