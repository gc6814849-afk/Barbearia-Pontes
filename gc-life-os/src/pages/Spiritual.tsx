import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Church, ExternalLink, HandHeart, Lightbulb, Plus, Quote } from 'lucide-react';
import { patch, put, useAll, type Rec } from '../db/db';
import type { Goal } from '../types';
import { BOOKS, PLANS, chapterId, chapterLabel, chapterUrl, planDay, verseOfDay, type ChapterRef } from '../content/bible';
import { addD, fmtFull, fmtMonthShort, fmtShort, monthsBack, today } from '../lib/dates';
import { num, plural } from '../lib/format';
import { Bar, Check, Empty, Field, Item, PageHead, RecordSheet, Section, Seg, Sheet, Stat, toast, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries } from '../ui/charts';
import { GoalCard, GoalSheet } from './Goals';

type Tab = 'hoje' | 'leitura' | 'oracao' | 'reflexoes' | 'igreja';

export async function toggleChapter(r: ChapterRef, read: boolean) {
  const id = chapterId(r);
  if (read) await put('bibleReads', { id, b: r.b, c: r.c, date: today() });
  else await patch('bibleReads', id, { deleted: 1, deletedAt: Date.now() });
}

export function useReading() {
  const reads = useAll('bibleReads') || [];
  const spiritual = useAll('spiritual') || [];
  const plan = spiritual.filter((s) => s.kind === 'plano' && s.active).sort((a, b) => b.createdAt - a.createdAt)[0];
  const readSet = useMemo(() => new Set(reads.map((r) => r.id)), [reads]);
  const pd = plan ? planDay(plan.planId, plan.start) : null;
  return { reads, readSet, plan, pd, spiritual };
}

export function readingStreak(reads: Rec[]) {
  const days = new Set(reads.map((r) => r.date));
  let n = 0;
  for (let d = days.has(today()) ? today() : addD(today(), -1); days.has(d); d = addD(d, -1)) n++;
  return n;
}

export default function Spiritual() {
  const [tab, setTab] = useState<Tab>('hoje');
  const r = useReading();
  const [edit, setEdit] = useState<{ kind: string; rec?: Rec } | null>(null);
  const of = (k: string) => r.spiritual.filter((s) => s.kind === k).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
  return (
    <div className="page">
      <PageHead title="Crescendo com Cristo" back />
      <div className="seg" style={{ width: '100%' }}>
        {([['hoje', 'Hoje'], ['leitura', 'Leitura'], ['oracao', 'Oração'], ['reflexoes', 'Reflexões'], ['igreja', 'Igreja']] as [Tab, string][]).map(([id, l]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      {tab === 'hoje' && <Today r={r} onAdd={(kind) => setEdit({ kind })} goTo={setTab} />}
      {tab === 'leitura' && <Reading r={r} />}
      {tab === 'oracao' && <Prayer requests={of('pedido')} journal={of('oracao')} onEdit={setEdit} />}
      {tab === 'reflexoes' && <Reflections list={[...of('reflexao'), ...of('devocional')].sort((a, b) => (b.date || '').localeCompare(a.date || ''))} verses={of('versiculo')} onEdit={setEdit} />}
      {tab === 'igreja' && <ChurchTab list={of('culto')} onEdit={setEdit} />}
      <SpiritualSheet edit={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function Today({ r, onAdd, goTo }: { r: ReturnType<typeof useReading>; onAdd: (k: string) => void; goTo: (t: Tab) => void }) {
  const v = verseOfDay();
  const goals = (useAll('goals') || []).filter((g) => g.area === 'espiritual' && g.status === 'ativo') as Goal[];
  const nav = useNavigate();
  const [goalEd, setGoalEd] = useState<Goal | null>(null);
  const todays = r.pd?.today || [];
  const doneToday = todays.filter((c) => r.readSet.has(chapterId(c))).length;
  const inPlan = r.pd ? r.pd.all.filter((c) => r.readSet.has(chapterId(c))).length : 0;
  const behind = r.pd ? r.pd.all.slice(0, r.pd.expectedByNow).filter((c) => !r.readSet.has(chapterId(c))).length : 0;
  const prayedToday = r.spiritual.some((s) => s.kind === 'oracao' && s.date === today());
  return (
    <>
      <div className="card section verse-card">
        <Quote size={20} />
        <p style={{ margin: 0, fontSize: 18, lineHeight: 1.45 }}>{v.text}</p>
        <span className="small" style={{ opacity: .8 }}>{v.ref} · Almeida</span>
        <button className="link small" style={{ color: 'inherit', textDecoration: 'underline', alignSelf: 'flex-start' }} onClick={async () => { await put('spiritual', { kind: 'versiculo', ref: v.ref, text: v.text, date: today() }); toast('Versículo guardado'); }}>Guardar versículo</button>
      </div>
      <Section title="Leitura de hoje" action={<button className="link" onClick={() => goTo('leitura')}>{r.plan ? 'Plano' : 'Escolher plano'}</button>}>
        {r.pd ? (
          <div className="card stack-sm">
            <div className="row-between small"><span>{r.pd.plan.name} · dia {r.pd.day} de {r.pd.plan.days}</span><span className="tnum muted">{doneToday}/{todays.length}</span></div>
            {todays.map((c) => (
              <div key={chapterId(c)} className="row" style={{ gap: 10 }}>
                <Check square checked={r.readSet.has(chapterId(c))} label={`Li ${chapterLabel(c)}`} onChange={(v) => toggleChapter(c, v)} />
                <span className="grow">{chapterLabel(c)}</span>
                <a className="link small row" style={{ gap: 4 }} href={chapterUrl(c)} target="_blank" rel="noreferrer">Ler <ExternalLink size={13} /></a>
              </div>
            ))}
            <Bar value={inPlan / r.pd.total} />
            <span className="xs muted">{num(inPlan)} de {num(r.pd.total)} capítulos do plano · {behind ? `${plural(behind, 'capítulo atrasado', 'capítulos atrasados')}` : 'em dia'} · leitura no app YouVersion (NVI)</span>
          </div>
        ) : <div className="card"><Empty title="Nenhum plano de leitura" text="Escolha um plano e o app mostra os capítulos de cada dia." action={<button className="btn btn-primary btn-sm" onClick={() => goTo('leitura')}>Escolher plano</button>} /></div>}
      </Section>
      <div className="grid-3 mt">
        <div className="card card-tight"><Stat k="Sequência de leitura" n={plural(readingStreak(r.reads), 'dia', 'dias')} /></div>
        <div className="card card-tight"><Stat k="Orou hoje" n={prayedToday ? 'Sim' : 'Ainda não'} /></div>
        <div className="card card-tight"><Stat k="Pedidos abertos" n={r.spiritual.filter((s) => s.kind === 'pedido' && !s.answered).length} /></div>
      </div>
      <div className="grid-3 mt">
        <button className="btn" onClick={() => onAdd('oracao')}><HandHeart size={16} />Oração</button>
        <button className="btn" onClick={() => onAdd('reflexao')}><Lightbulb size={16} />Reflexão</button>
        <button className="btn" onClick={() => onAdd('culto')}><Church size={16} />Culto</button>
      </div>
      <Section title="Metas espirituais" action={<button className="link" onClick={() => nav('/metas?area=espiritual')}>Ver todas</button>}>
        {goals.length ? <div className="stack">{goals.map((g) => <GoalCard key={g.id} g={g} onEdit={() => setGoalEd(g)} />)}</div> : <p className="small muted">Nenhuma meta espiritual. Crie em Objetivos, área Espiritual.</p>}
      </Section>
      <GoalSheet open={!!goalEd} goal={goalEd} onClose={() => setGoalEd(null)} />
    </>
  );
}

function Reading({ r }: { r: ReturnType<typeof useReading> }) {
  const [pick, setPick] = useState(false);
  const [planId, setPlanId] = useState(PLANS[0].id);
  const [start, setStart] = useState(today());
  const [book, setBook] = useState<number | null>(null);
  const behind = r.pd ? r.pd.all.slice(0, r.pd.expectedByNow).filter((c) => !r.readSet.has(chapterId(c))) : [];
  const startPlan = async () => {
    for (const p of r.spiritual.filter((s) => s.kind === 'plano' && s.active)) await patch('spiritual', p.id, { active: false, endedAt: today() });
    await put('spiritual', { kind: 'plano', planId, start, active: true, date: start });
    toast('Plano iniciado'); setPick(false);
  };
  const totalRead = r.reads.length;
  return (
    <>
      {r.pd ? (
        <div className="card section stack-sm">
          <div className="row-between"><span className="strong">{r.pd.plan.name}</span><button className="link small" onClick={() => setPick(true)}>Trocar</button></div>
          <span className="small muted">Começou em {fmtFull(r.plan!.start)} · termina em {fmtFull(r.pd.endDate)}</span>
          <Bar value={r.pd.all.filter((c) => r.readSet.has(chapterId(c))).length / r.pd.total} />
        </div>
      ) : <button className="btn btn-primary btn-block section" onClick={() => setPick(true)}><BookOpen size={16} />Escolher plano de leitura</button>}
      {behind.length > 0 && (
        <Section title={`Atrasados (${behind.length})`}>
          <div className="group">{behind.slice(0, 15).map((c) => <div key={chapterId(c)} className="item"><Check square checked={false} label={`Li ${chapterLabel(c)}`} onChange={(v) => toggleChapter(c, v)} /><span className="grow">{chapterLabel(c)}</span><a className="link small" href={chapterUrl(c)} target="_blank" rel="noreferrer">Ler</a></div>)}</div>
          {behind.length > 15 && <p className="xs muted mt">E mais {behind.length - 15}.</p>}
        </Section>
      )}
      <Section title="Livros" action={<span className="small muted">{num(totalRead)} de 1.189 capítulos lidos</span>}>
        <div className="book-grid">
          {BOOKS.map((b, i) => {
            const n = Array.from({ length: b.ch }, (_, k) => r.readSet.has(`${i}:${k + 1}`)).filter(Boolean).length;
            return <button key={b.usfm} className={`book ${n === b.ch ? 'full' : n ? 'part' : ''}`} onClick={() => setBook(i)}><span className="small">{b.name}</span><span className="xs muted tnum">{n}/{b.ch}</span></button>;
          })}
        </div>
      </Section>
      <Sheet open={pick} onClose={() => setPick(false)} title="Plano de leitura" action={<button className="btn btn-primary btn-sm" onClick={startPlan}>Começar</button>}>
        <div className="form">
          <div className="group">{PLANS.map((p) => <Item key={p.id} title={p.name} sub={`${p.days} dias · ${p.desc}`} onClick={() => setPlanId(p.id)} right={<span className={`radio ${planId === p.id ? 'on' : ''}`} aria-hidden />} />)}</div>
          <Field label="Início" hint="Capítulos que você já marcou como lidos continuam valendo."><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        </div>
      </Sheet>
      <Sheet open={book != null} onClose={() => setBook(null)} title={book != null ? BOOKS[book].name : ''}>
        {book != null && (
          <div className="stack">
            <div className="chapter-grid">{Array.from({ length: BOOKS[book].ch }, (_, k) => { const ref = { b: book, c: k + 1 }; const on = r.readSet.has(chapterId(ref)); return <button key={k} className={`chapter ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${chapterLabel(ref)}${on ? ', lido' : ''}`} onClick={() => toggleChapter(ref, !on)}>{k + 1}</button>; })}</div>
            <p className="xs muted">Toque para marcar como lido. Para ler, abra o capítulo no YouVersion:</p>
            <a className="btn" href={chapterUrl({ b: book, c: 1 })} target="_blank" rel="noreferrer">Abrir {BOOKS[book].name} 1 <ExternalLink size={14} /></a>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Prayer({ requests, journal, onEdit }: { requests: Rec[]; journal: Rec[]; onEdit: (e: { kind: string; rec?: Rec }) => void }) {
  const [view, setView] = useState<'abertos' | 'respondidos' | 'diario'>('abertos');
  const open = requests.filter((p) => !p.answered), answered = requests.filter((p) => p.answered);
  return (
    <>
      <div className="row-between section">
        <Seg value={view} onChange={setView} options={[{ id: 'abertos', label: `Pedidos (${open.length})` }, { id: 'respondidos', label: `Respondidos (${answered.length})` }, { id: 'diario', label: 'Diário' }]} />
      </div>
      <div className="grid-2 mt"><button className="btn" onClick={() => onEdit({ kind: 'pedido' })}><Plus size={16} />Pedido</button><button className="btn" onClick={() => onEdit({ kind: 'oracao' })}><Plus size={16} />Oração do dia</button></div>
      {view === 'abertos' && (open.length ? <div className="group mt">{open.map((p) => <Item key={p.id} icon={<HandHeart size={16} />} title={p.title} sub={[p.forWhom ? `por ${p.forWhom}` : '', `desde ${fmtShort(p.date)}`].filter(Boolean).join(' · ')} onClick={() => onEdit({ kind: 'pedido', rec: p })} chevron />)}</div> : <div className="card mt"><Empty title="Nenhum pedido aberto" /></div>)}
      {view === 'respondidos' && (answered.length ? <div className="group mt">{answered.map((p) => <Item key={p.id} icon={<HandHeart size={16} />} iconClass="ico-pos" title={p.title} sub={[`respondido em ${fmtShort(p.answeredAt || p.date)}`, p.answerNote].filter(Boolean).join(' · ')} onClick={() => onEdit({ kind: 'pedido', rec: p })} chevron />)}</div> : <div className="card mt"><Empty title="Ainda sem respostas registradas" text="Quando um pedido for respondido, abra-o e marque como respondido." /></div>)}
      {view === 'diario' && (journal.length ? <div className="group mt">{journal.map((p) => <Item key={p.id} title={fmtFull(p.date)} sub={<span className="clamp-2">{p.body}</span>} onClick={() => onEdit({ kind: 'oracao', rec: p })} chevron />)}</div> : <div className="card mt"><Empty title="Diário de oração vazio" text="Escreva suas orações, agradecimentos e o que Deus tem falado." /></div>)}
    </>
  );
}

function Reflections({ list, verses, onEdit }: { list: Rec[]; verses: Rec[]; onEdit: (e: { kind: string; rec?: Rec }) => void }) {
  return (
    <>
      <div className="grid-2 section"><button className="btn" onClick={() => onEdit({ kind: 'reflexao' })}><Plus size={16} />Reflexão</button><button className="btn" onClick={() => onEdit({ kind: 'devocional' })}><Plus size={16} />Devocional</button></div>
      <Section title="Reflexões e devocionais">
        {list.length ? <div className="group">{list.map((p) => <Item key={p.id} icon={<Lightbulb size={16} />} title={p.title || (p.kind === 'devocional' ? 'Devocional' : 'Reflexão')} sub={[fmtShort(p.date), p.passage, String(p.body || '').slice(0, 90)].filter(Boolean).join(' · ')} onClick={() => onEdit({ kind: p.kind, rec: p })} chevron />)}</div> : <p className="small muted">O que você aprendeu na leitura, na pregação ou no dia a dia.</p>}
      </Section>
      <Section title="Versículos guardados" action={<button className="link" onClick={() => onEdit({ kind: 'versiculo' })}>Adicionar</button>}>
        {verses.length ? <div className="group">{verses.map((p) => <Item key={p.id} icon={<Quote size={16} />} title={p.ref} sub={p.text} onClick={() => onEdit({ kind: 'versiculo', rec: p })} chevron />)}</div> : <p className="small muted">Guarde o versículo do dia ou os que marcarem você.</p>}
      </Section>
    </>
  );
}

function ChurchTab({ list, onEdit }: { list: Rec[]; onEdit: (e: { kind: string; rec?: Rec }) => void }) {
  const months = monthsBack(6);
  const data = months.map((m) => ({ mes: fmtMonthShort(m), vezes: list.filter((c) => c.date?.startsWith(m)).length }));
  return (
    <>
      <div className="row-between section"><span className="small muted">{plural(list.filter((c) => c.date?.startsWith(today().slice(0, 7))).length, 'presença', 'presenças')} neste mês</span><button className="btn btn-sm btn-primary" onClick={() => onEdit({ kind: 'culto' })}><Plus size={14} />Registrar</button></div>
      {list.length > 0 && <Section title="Frequência (6 meses)"><div className="card"><BarSeries data={data} x="mes" series={[{ key: 'vezes', name: 'Presenças' }]} height={170} /></div></Section>}
      <Section title="Histórico">
        {list.length ? <div className="group">{list.map((c) => <Item key={c.id} icon={<Church size={16} />} title={[c.type || 'Culto', c.theme].filter(Boolean).join(' · ')} sub={[fmtFull(c.date), c.church, c.preacher].filter(Boolean).join(' · ')} onClick={() => onEdit({ kind: 'culto', rec: c })} chevron />)}</div> : <div className="card"><Empty title="Nenhuma presença registrada" /></div>}
      </Section>
    </>
  );
}

const FIELDS: Record<string, { title: string; fields: FieldDef[] }> = {
  pedido: { title: 'Pedido de oração', fields: [{ key: 'title', label: 'Pedido', type: 'text', required: true }, { key: 'forWhom', label: 'Por quem', type: 'text' }, { key: 'date', label: 'Desde', type: 'date', required: true }, { key: 'body', label: 'Detalhes', type: 'textarea' }, { key: 'answered', label: 'Respondido', type: 'switch' }, { key: 'answeredAt', label: 'Respondido em', type: 'date' }, { key: 'answerNote', label: 'Como foi respondido', type: 'textarea' }] },
  oracao: { title: 'Oração', fields: [{ key: 'date', label: 'Data', type: 'date', required: true }, { key: 'body', label: 'Oração', type: 'textarea', required: true }] },
  reflexao: { title: 'Reflexão', fields: [{ key: 'date', label: 'Data', type: 'date', required: true }, { key: 'title', label: 'Título', type: 'text' }, { key: 'passage', label: 'Passagem', type: 'text', placeholder: 'Ex.: João 15:1-8' }, { key: 'body', label: 'Reflexão', type: 'textarea', required: true }] },
  devocional: { title: 'Devocional', fields: [{ key: 'date', label: 'Data', type: 'date', required: true }, { key: 'title', label: 'Tema', type: 'text' }, { key: 'passage', label: 'Passagem', type: 'text' }, { key: 'body', label: 'O que aprendi', type: 'textarea', required: true }, { key: 'apply', label: 'Como vou aplicar', type: 'textarea' }] },
  versiculo: { title: 'Versículo', fields: [{ key: 'ref', label: 'Referência', type: 'text', required: true }, { key: 'text', label: 'Texto', type: 'textarea', required: true }, { key: 'date', label: 'Data', type: 'date' }] },
  culto: { title: 'Presença', fields: [{ key: 'date', label: 'Data', type: 'date', required: true }, { key: 'type', label: 'Tipo', type: 'chips', options: ['Culto', 'Célula', 'EBD', 'Vigília', 'Evento', 'Outro'].map((x) => ({ id: x, label: x })) }, { key: 'church', label: 'Igreja', type: 'text' }, { key: 'preacher', label: 'Pregador', type: 'text' }, { key: 'theme', label: 'Tema / passagem', type: 'text' }, { key: 'notes', label: 'Anotações da pregação', type: 'textarea' }] },
};

function SpiritualSheet({ edit, onClose }: { edit: { kind: string; rec?: Rec } | null; onClose: () => void }) {
  const list = useAll('spiritual') || [];
  if (!edit) return null;
  const cfg = FIELDS[edit.kind];
  const lastChurch = edit.kind === 'culto' ? list.filter((s) => s.kind === 'culto').sort((a, b) => b.date.localeCompare(a.date))[0]?.church : undefined;
  return (
    <RecordSheet open onClose={onClose} collection="spiritual" title={edit.rec ? cfg.title : `Novo: ${cfg.title.toLowerCase()}`} fields={cfg.fields} initial={edit.rec || null}
      defaults={{ kind: edit.kind, date: today(), type: edit.kind === 'culto' ? 'Culto' : undefined, church: lastChurch }} what="este registro"
      onSaved={(rec) => { if (rec.kind === 'pedido' && rec.answered && !rec.answeredAt) patch('spiritual', rec.id, { answeredAt: today() }); }} />
  );
}
