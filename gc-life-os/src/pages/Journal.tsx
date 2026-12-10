import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, BookHeart, Dumbbell, Flag, FolderCheck, GraduationCap, HandHeart, Lock, Plus, Search, Trophy } from 'lucide-react';
import { useAll } from '../db/db';
import { JOURNAL_CATS, type Goal, type JournalEntry } from '../types';
import { personalRecords } from '../calc/workout';
import { fmtFull, fmtMonth, today } from '../lib/dates';
import { norm, pct } from '../lib/format';
import { Chips, Empty, Item, PageHead, RecordSheet, Section, Seg, useEditor, type FieldDef } from '../ui/ui';

const MOOD = ['', 'Muito mal', 'Mal', 'Neutro', 'Bem', 'Muito bem'];

export default function Journal() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') === 'evolucao' ? 'evolucao' : 'diario';
  return (
    <div className="page">
      <PageHead title="Diário" back sub={<span className="row" style={{ gap: 4 }}><Lock size={13} />Privado. Fica no seu aparelho e na sua conta.</span>} />
      <Seg value={tab} onChange={(v) => setParams(v === 'evolucao' ? { aba: 'evolucao' } : {}, { replace: true })} options={[{ id: 'diario', label: 'Diário' }, { id: 'evolucao', label: 'Minha evolução' }]} />
      {tab === 'diario' ? <Entries /> : <Evolution />}
    </div>
  );
}

const fields: FieldDef[] = [
  { key: 'date', label: 'Data', type: 'date', required: true },
  { key: 'category', label: 'Categoria', type: 'chips', options: JOURNAL_CATS },
  { key: 'title', label: 'Título (opcional)', type: 'text' },
  { key: 'body', label: 'Texto', type: 'textarea', required: true, placeholder: 'Escreva livremente…' },
  { key: 'mood', label: 'Como você está', type: 'rating' },
];

function Entries() {
  const entries = (useAll('journal', (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) || []) as JournalEntry[];
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const ed = useEditor();
  const list = entries.filter((e) => (!cat || e.category === cat) && (!q || norm(`${e.title || ''} ${e.body}`).includes(norm(q))));
  const months = [...new Set(list.map((e) => e.date.slice(0, 7)))];
  return (
    <>
      <div className="row section"><Search size={18} color="var(--muted)" /><input className="input grow" placeholder="Buscar no diário" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-primary" onClick={ed.create}><Plus size={16} />Escrever</button></div>
      <div className="chips-scroll mt"><Chips value={cat} onChange={(v: string) => setCat(v === cat ? '' : v)} options={JOURNAL_CATS} /></div>
      {list.length ? months.map((m) => (
        <Section key={m} title={<span className="cap">{fmtMonth(m)}</span>}>
          <div className="group">{list.filter((e) => e.date.startsWith(m)).map((e) => <Item key={e.id} title={e.title || e.body.split('\n')[0].slice(0, 70)} sub={<span className="clamp-2">{[fmtFull(e.date), JOURNAL_CATS.find((c) => c.id === e.category)?.label, e.mood ? MOOD[e.mood] : ''].filter(Boolean).join(' · ')}{e.title ? ' — ' + e.body.slice(0, 120) : ''}</span>} onClick={() => ed.edit(e)} chevron />)}</div>
        </Section>
      )) : <div className="card section"><Empty title={entries.length ? 'Nada encontrado' : 'Seu diário está vazio'} text={entries.length ? 'Tente outra busca ou categoria.' : 'Acontecimentos, pensamentos, dificuldades, aprendizados e gratidão. Só você lê.'} /></div>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="journal" title={ed.rec ? 'Editar registro' : 'Novo registro'} fields={fields} initial={ed.rec} defaults={{ date: today(), category: cat || 'acontecimento' }} what="este registro" />
    </>
  );
}

interface Milestone { date: string; title: string; sub?: string; kind: string; icon: ReactNode }

/** Linha do tempo montada só com o que você registrou: nada é presumido. */
function Evolution() {
  const journal = (useAll('journal') || []) as JournalEntry[];
  const goals = (useAll('goals') || []) as Goal[];
  const sessions = useAll('workoutSessions') || [];
  const sims = useAll('simulados') || [];
  const projects = useAll('projects') || [];
  const spiritual = useAll('spiritual') || [];
  const items = useAll('studyItems') || [];
  const weights = useAll('weights', (a, b) => a.date.localeCompare(b.date)) || [];
  const [kind, setKind] = useState('');
  const ed = useEditor();
  const all = useMemo(() => {
    const out: Milestone[] = [];
    journal.filter((j) => j.category === 'conquista').forEach((j) => out.push({ date: j.date, title: j.title || j.body.slice(0, 80), sub: j.title ? j.body.slice(0, 140) : undefined, kind: 'conquista', icon: <Award size={16} /> }));
    goals.filter((g) => g.status === 'concluido').forEach((g) => out.push({ date: g.completedAt || new Date(g.updatedAt).toISOString().slice(0, 10), title: `Meta concluída: ${g.title}`, sub: g.why, kind: 'meta', icon: <Flag size={16} /> }));
    [...personalRecords(sessions).values()].forEach((p) => out.push({ date: p.date, title: `Recorde: ${p.name} — ${p.kg} kg × ${p.reps}`, kind: 'treino', icon: <Dumbbell size={16} /> }));
    sims.forEach((s) => out.push({ date: s.date, title: `Simulado: ${s.name}`, sub: `${s.correct}/${s.total} certas (${pct(s.correct / s.total)})`, kind: 'estudos', icon: <GraduationCap size={16} /> }));
    const byMonth = new Map<string, number>();
    items.filter((i) => i.status === 'concluido' && i.studiedAt).forEach((i) => byMonth.set(i.studiedAt.slice(0, 7), (byMonth.get(i.studiedAt.slice(0, 7)) || 0) + 1));
    byMonth.forEach((n, m) => out.push({ date: m + '-28' > today() ? today() : m + '-28', title: `${n} ${n === 1 ? 'conteúdo concluído' : 'conteúdos concluídos'} em ${fmtMonth(m)}`, kind: 'estudos', icon: <GraduationCap size={16} /> }));
    projects.filter((p) => p.status === 'concluido').forEach((p) => out.push({ date: p.completedAt || new Date(p.updatedAt).toISOString().slice(0, 10), title: `Projeto concluído: ${p.name}`, kind: 'projeto', icon: <FolderCheck size={16} /> }));
    spiritual.filter((s) => s.kind === 'pedido' && s.answered).forEach((s) => out.push({ date: s.answeredAt || s.date, title: `Oração respondida: ${s.title}`, sub: s.answerNote, kind: 'espiritual', icon: <HandHeart size={16} /> }));
    if (weights.length > 1) {
      const f = weights[0], l = weights[weights.length - 1];
      out.push({ date: l.date, title: `Peso: ${f.kg} kg → ${l.kg} kg`, sub: `Desde ${fmtFull(f.date)}`, kind: 'saude', icon: <Trophy size={16} /> });
    }
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }, [journal, goals, sessions, sims, projects, spiritual, items, weights]);
  const kinds = [['conquista', 'Conquistas'], ['meta', 'Metas'], ['treino', 'Treino'], ['estudos', 'Estudos'], ['projeto', 'Projetos'], ['espiritual', 'Espiritual'], ['saude', 'Saúde']].filter(([k]) => all.some((m) => m.kind === k)).map(([id, label]) => ({ id, label }));
  const list = all.filter((m) => !kind || m.kind === kind);
  const years = [...new Set(list.map((m) => m.date.slice(0, 4)))];
  return (
    <>
      <p className="small ink-2 section">Suas conquistas, metas concluídas, recordes, simulados, projetos e orações respondidas, em ordem. Tudo vem dos seus registros.</p>
      <div className="row mt" style={{ flexWrap: 'wrap' }}><button className="btn btn-primary btn-sm" onClick={ed.create}><BookHeart size={15} />Registrar conquista</button></div>
      {kinds.length > 1 && <div className="chips-scroll mt"><Chips value={kind} onChange={(v: string) => setKind(v === kind ? '' : v)} options={kinds} /></div>}
      {list.length ? years.map((y) => (
        <Section key={y} title={y}>
          <div className="group">{list.filter((m) => m.date.startsWith(y)).map((m, i) => <Item key={i} icon={m.icon} iconClass="ico-accent" title={m.title} sub={[fmtFull(m.date), m.sub].filter(Boolean).join(' · ')} />)}</div>
        </Section>
      )) : <div className="card section"><Empty title="Sua linha do tempo começa aqui" text="Registre conquistas, conclua metas, bata recordes nos treinos — tudo aparece nesta página." /></div>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="journal" title="Nova conquista" fields={fields} initial={ed.rec} defaults={{ date: today(), category: 'conquista' }} what="esta conquista" />
    </>
  );
}
