import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, FileText, FolderKanban, Link2, Paperclip, Plus, Trash2 } from 'lucide-react';
import { patch, put, uid, useAll, useOne, type Rec } from '../db/db';
import type { Project, ProjectEntry, Task } from '../types';
import { daysBetween, fmtFull, fmtMonthShort, fmtShort, monthsBack, today } from '../lib/dates';
import { money, money0, sum } from '../lib/format';
import { Bar, Check, Chips, confirmDialog, confirmRemove, Empty, Field, Item, PageHead, RecordSheet, Section, Seg, Stat, toast, useEditor, type FieldDef } from '../ui/ui';
import { BarSeries } from '../ui/charts';
import { projectMoney } from '../calc/projectMoney';
import { TaskSheet } from '../components/AgendaForms';
import { AgendaRow } from './Agenda';

const STATUS = [
  { id: 'ativo', label: 'Ativos' },
  { id: 'ideia', label: 'Ideias' },
  { id: 'pausado', label: 'Pausados' },
  { id: 'concluido', label: 'Concluídos' },
] as const;
const ENTRY_TYPES = [{ id: 'receita', label: 'Receita' }, { id: 'despesa', label: 'Despesa' }, { id: 'investimento', label: 'Investimento' }];

export function projectProgress(p: Project, tasks: Task[]) {
  const st = p.stages || [];
  const tk = tasks.filter((t) => t.projectId === p.id);
  const total = st.length + tk.length;
  return total ? (st.filter((s) => s.done).length + tk.filter((t) => t.done).length) / total : p.status === 'concluido' ? 1 : 0;
}

const projectFields: FieldDef[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true },
  { key: 'status', label: 'Status', type: 'chips', options: [{ id: 'ideia', label: 'Ideia' }, { id: 'ativo', label: 'Ativo' }, { id: 'pausado', label: 'Pausado' }, { id: 'concluido', label: 'Concluído' }] },
  { key: 'description', label: 'Descrição', type: 'textarea' },
  { key: 'objective', label: 'Objetivo', type: 'textarea', placeholder: 'O que precisa acontecer para o projeto dar certo?' },
  { key: 'deadline', label: 'Prazo', type: 'date' },
  { key: 'plannedInvestment', label: 'Investimento previsto', type: 'money' },
];

export default function Projects() {
  const { id } = useParams();
  return id ? <Detail id={id} /> : <List />;
}

function List() {
  const nav = useNavigate();
  const projects = (useAll('projects', (a, b) => (a.deadline || '9').localeCompare(b.deadline || '9') || a.name.localeCompare(b.name)) || []) as Project[];
  const entries = (useAll('projectEntries') || []) as ProjectEntry[];
  const tasks = (useAll('tasks') || []) as Task[];
  const [status, setStatus] = useState<string>('ativo');
  const ed = useEditor();
  const list = projects.filter((p) => p.status === status);
  const tot = projectMoney(entries.filter((e) => projects.some((p) => p.id === e.projectId)));
  return (
    <div className="page">
      <PageHead title="Projetos" back actions={<button className="icon-btn accent" aria-label="Novo projeto" onClick={ed.create}><Plus size={20} /></button>} />
      <div className="grid-3">
        <div className="card card-tight"><Stat k="Ativos" n={projects.filter((p) => p.status === 'ativo').length} d={`${projects.filter((p) => p.status === 'pausado').length} pausados`} /></div>
        <div className="card card-tight"><Stat k="Investido + gasto" n={money0(tot.inv + tot.exp)} /></div>
        <div className="card card-tight"><Stat k="Resultado" n={<span className={tot.result < 0 ? 'neg' : tot.result > 0 ? 'pos' : ''}>{money0(tot.result)}</span>} d={`receitas ${money0(tot.rec)}`} /></div>
      </div>
      <p className="xs muted mt">O dinheiro dos projetos fica separado das suas finanças pessoais.</p>
      <div className="chips-scroll section"><Chips value={status} onChange={setStatus} options={STATUS.map((s) => ({ id: s.id, label: `${s.label} (${projects.filter((p) => p.status === s.id).length})` }))} /></div>
      {list.length ? (
        <div className="stack mt">
          {list.map((p) => {
            const m = projectMoney(entries.filter((e) => e.projectId === p.id));
            const prog = projectProgress(p, tasks);
            const left = p.deadline ? daysBetween(today(), p.deadline) : null;
            return (
              <button key={p.id} className="card stack-sm" style={{ textAlign: 'left', width: '100%', cursor: 'pointer', font: 'inherit', color: 'inherit' }} onClick={() => nav('/projetos/' + p.id)}>
                <div className="row-between"><span className="row strong" style={{ gap: 8 }}><FolderKanban size={17} />{p.name}</span><span className="small muted">{Math.round(prog * 100)}%</span></div>
                {p.description && <span className="small ink-2 clamp-2">{p.description}</span>}
                <Bar value={prog} />
                <span className="xs muted">{[left != null ? (left >= 0 ? `prazo em ${left} dias` : `prazo vencido há ${-left} dias`) : 'sem prazo', `resultado ${money0(m.result)}`, m.inv ? `investido ${money0(m.inv)}` : ''].filter(Boolean).join(' · ')}</span>
              </button>
            );
          })}
        </div>
      ) : <div className="card mt"><Empty title={`Nenhum projeto ${STATUS.find((s) => s.id === status)?.label.toLowerCase()}`} text="Organize ideias e negócios com etapas, tarefas e um caixa separado." action={<button className="btn btn-primary btn-sm" onClick={ed.create}>Novo projeto</button>} /></div>}
      <RecordSheet open={ed.open} onClose={ed.close} collection="projects" title="Novo projeto" fields={projectFields} initial={ed.rec} defaults={{ status: 'ativo', stages: [] }} what="este projeto" onSaved={(r) => nav('/projetos/' + r.id)} />
    </div>
  );
}

function Detail({ id }: { id: string }) {
  const nav = useNavigate();
  const p = useOne<Project>('projects', id);
  const entries = ((useAll('projectEntries', (a, b) => b.date.localeCompare(a.date)) || []) as ProjectEntry[]).filter((e) => e.projectId === id);
  const tasks = ((useAll('tasks') || []) as Task[]).filter((t) => t.projectId === id);
  const files = (useAll('attachments') || []).filter((f) => f.parentId === id);
  const [edit, setEdit] = useState(false);
  const [entryEd, setEntryEd] = useState<Rec | 'new' | null>(null);
  const [taskEd, setTaskEd] = useState<Task | 'new' | null>(null);
  const [stage, setStage] = useState('');
  const [notes, setNotes] = useState<string | null>(null);
  const [link, setLink] = useState({ name: '', url: '' });
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (p && notes === null) setNotes(p.notes || ''); }, [p]);
  useEffect(() => { if (notes === null || !p || notes === (p.notes || '')) return; const t = setTimeout(() => patch('projects', id, { notes }), 600); return () => clearTimeout(t); }, [notes]);
  if (p === undefined) return <div className="page" />;
  if (p === null) return <div className="page"><PageHead title="Projeto" back="/projetos" /><Empty title="Projeto não encontrado" text="Ele pode ter sido excluído. Veja a Lixeira em Perfil." /></div>;
  const m = projectMoney(entries);
  const prog = projectProgress(p, tasks);
  const stages = p.stages || [];
  const setStages = (s: Project['stages']) => patch('projects', id, { stages: s });
  const months = monthsBack(6);
  const chart = months.map((mk) => ({ mes: fmtMonthShort(mk), receitas: sum(entries.filter((e) => e.type === 'receita' && e.date.startsWith(mk)).map((e) => e.amount)), saidas: sum(entries.filter((e) => e.type !== 'receita' && e.date.startsWith(mk)).map((e) => e.amount)) }));
  const openTasks = tasks.filter((t) => !t.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const doneTasks = tasks.filter((t) => t.done);
  const addFile = async (f: File) => {
    if (f.size > 15 * 1024 * 1024) return toast('Arquivo grande demais (máximo 15 MB)');
    await put('attachments', { parentId: id, name: f.name, type: f.type, size: f.size, blob: f });
    toast('Arquivo anexado neste aparelho');
  };
  const openFile = (f: Rec) => { const url = URL.createObjectURL(f.blob); window.open(url, '_blank'); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  const entryFields: FieldDef[] = [
    { key: 'type', label: 'Tipo', type: 'chips', options: ENTRY_TYPES },
    { key: 'description', label: 'Descrição', type: 'text', required: true },
    { key: 'amount', label: 'Valor', type: 'money', required: true },
    { key: 'date', label: 'Data', type: 'date', required: true },
    { key: 'category', label: 'Categoria (opcional)', type: 'text', placeholder: 'Ex.: estoque, anúncios, frete' },
    { key: 'notes', label: 'Observações', type: 'textarea' },
  ];
  return (
    <div className="page">
      <PageHead title={p.name} back="/projetos" sub={p.description} actions={<button className="btn btn-sm" onClick={() => setEdit(true)}>Editar</button>} />
      <Seg value={p.status} onChange={(s) => patch('projects', id, { status: s, completedAt: s === 'concluido' ? today() : null })} options={[{ id: 'ideia', label: 'Ideia' }, { id: 'ativo', label: 'Ativo' }, { id: 'pausado', label: 'Pausado' }, { id: 'concluido', label: 'Concluído' }]} />
      <div className="grid-2 section">
        <div className="card card-tight"><Stat k="Progresso" n={`${Math.round(prog * 100)}%`} d={p.deadline ? `prazo ${fmtFull(p.deadline)}` : 'sem prazo'} /><Bar value={prog} /></div>
        <div className="card card-tight"><Stat k="Resultado" n={<span className={m.result < 0 ? 'neg' : m.result > 0 ? 'pos' : ''}>{money(m.result)}</span>} d="receitas − despesas − investimentos" /></div>
      </div>
      <div className="grid-3 mt">
        <div className="card card-tight"><Stat k="Investido" n={money0(m.inv)} d={p.plannedInvestment ? `previsto ${money0(p.plannedInvestment)}` : undefined} /></div>
        <div className="card card-tight"><Stat k="Receitas" n={money0(m.rec)} /></div>
        <div className="card card-tight"><Stat k="Despesas" n={money0(m.exp)} /></div>
      </div>
      {p.objective && <div className="card-flat small mt"><b>Objetivo:</b> {p.objective}</div>}

      <div className="cols">
        <div>
          <Section title={`Etapas (${stages.filter((s) => s.done).length}/${stages.length})`}>
            <div className="group">
              {stages.map((s, i) => (
                <div key={s.id} className={`item ${s.done ? 'done' : ''}`}>
                  <Check checked={s.done} label={s.title} onChange={(v) => setStages(stages.map((x) => (x.id === s.id ? { ...x, done: v } : x)))} />
                  <span className="grow t">{s.title}</span>
                  <button className="icon-btn" aria-label="Subir etapa" disabled={i === 0} onClick={() => { const a = [...stages]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; setStages(a); }}><ArrowUp size={15} /></button>
                  <button className="icon-btn" aria-label="Descer etapa" disabled={i === stages.length - 1} onClick={() => { const a = [...stages]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; setStages(a); }}><ArrowDown size={15} /></button>
                  <button className="icon-btn" aria-label="Remover etapa" onClick={async () => { if (await confirmDialog({ title: 'Remover etapa?', message: s.title, ok: 'Remover', danger: true })) setStages(stages.filter((x) => x.id !== s.id)); }}><Trash2 size={15} /></button>
                </div>
              ))}
              <div className="item"><input className="input grow" placeholder="Nova etapa" value={stage} onChange={(e) => setStage(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && stage.trim()) { setStages([...stages, { id: uid(), title: stage.trim(), done: false }]); setStage(''); } }} /><button className="btn btn-sm" disabled={!stage.trim()} onClick={() => { setStages([...stages, { id: uid(), title: stage.trim(), done: false }]); setStage(''); }}>Adicionar</button></div>
            </div>
          </Section>
          <Section title={`Tarefas (${openTasks.length} abertas)`} action={<button className="link" onClick={() => setTaskEd('new')}>Nova</button>}>
            {tasks.length ? <div className="group">{[...openTasks, ...doneTasks].map((t) => <AgendaRow key={t.id} it={{ kind: 'task', id: t.id, title: t.title, time: t.dueTime, task: t, late: !t.done && !!t.due && t.due < today() }} onTask={(k) => setTaskEd(k)} onEvent={() => {}} />)}</div> : <p className="small muted">As tarefas criadas aqui também aparecem na Agenda.</p>}
          </Section>
        </div>
        <div>
          <Section title="Caixa do projeto" action={<button className="link" onClick={() => setEntryEd('new')}>Lançar</button>}>
            {entries.some((e) => months.includes(e.date.slice(0, 7))) && <div className="card"><BarSeries data={chart} x="mes" series={[{ key: 'receitas', name: 'Receitas' }, { key: 'saidas', name: 'Despesas e investimentos' }]} fmt={(v) => money0(v)} height={170} /></div>}
            {entries.length ? <div className="group mt">{entries.map((e) => <Item key={e.id} title={e.description} sub={[fmtShort(e.date), ENTRY_TYPES.find((t) => t.id === e.type)?.label, (e as any).category].filter(Boolean).join(' · ')} value={<span className={e.type === 'receita' ? 'pos' : ''}>{e.type === 'receita' ? '+' : '−'}{money(e.amount)}</span>} onClick={() => setEntryEd(e)} chevron />)}</div> : <p className="small muted">Registre aqui receitas, despesas e investimentos do projeto.</p>}
          </Section>
          <Section title="Links e arquivos">
            <div className="group">
              {(p.links || []).map((l, i) => <Item key={i} icon={<Link2 size={16} />} title={<a className="link" href={l.url} target="_blank" rel="noreferrer">{l.name || l.url}</a>} right={<button className="icon-btn" aria-label="Remover link" onClick={() => patch('projects', id, { links: (p.links || []).filter((_, j) => j !== i) })}><Trash2 size={15} /></button>} />)}
              {files.map((f) => <Item key={f.id} icon={<FileText size={16} />} title={f.name} sub={`${Math.round(f.size / 1024)} KB · só neste aparelho`} onClick={() => openFile(f)} right={<button className="icon-btn" aria-label="Excluir arquivo" onClick={(e) => { e.stopPropagation(); confirmRemove('attachments', f, 'este arquivo'); }}><Trash2 size={15} /></button>} />)}
              <div className="item" style={{ flexWrap: 'wrap', gap: 8 }}>
                <input className="input" style={{ flex: '1 1 120px' }} placeholder="Nome" value={link.name} onChange={(e) => setLink({ ...link, name: e.target.value })} />
                <input className="input" style={{ flex: '2 1 180px' }} type="url" placeholder="https://" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
                <button className="btn btn-sm" disabled={!/^https?:\/\//.test(link.url)} onClick={() => { patch('projects', id, { links: [...(p.links || []), { name: link.name.trim(), url: link.url.trim() }] }); setLink({ name: '', url: '' }); }}>Adicionar link</button>
              </div>
            </div>
            <button className="btn btn-block mt" onClick={() => fileRef.current?.click()}><Paperclip size={16} />Anexar arquivo</button>
            <input ref={fileRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ''; }} />
            <p className="xs muted mt">Arquivos ficam guardados só neste aparelho e não entram na sincronização. Para documentos importantes, prefira um link do Google Drive ou iCloud.</p>
          </Section>
          <Section title="Anotações">
            <textarea className="textarea" style={{ minHeight: 140 }} value={notes ?? ''} onChange={(e) => setNotes(e.target.value)} placeholder="Ideias, fornecedores, aprendizados… (salva sozinho)" />
          </Section>
        </div>
      </div>

      <RecordSheet open={edit} onClose={() => setEdit(false)} collection="projects" title="Editar projeto" fields={projectFields} initial={p} what="este projeto"
        />
      <RecordSheet open={!!entryEd} onClose={() => setEntryEd(null)} collection="projectEntries" title={entryEd === 'new' ? 'Novo lançamento' : 'Lançamento'} fields={entryFields} initial={entryEd === 'new' ? null : entryEd} defaults={{ projectId: id, type: 'despesa', date: today() }} what="este lançamento" />
      <TaskSheet open={!!taskEd} onClose={() => setTaskEd(null)} task={taskEd === 'new' ? null : taskEd} defaults={{ projectId: id, category: 'Projetos' }} />
    </div>
  );
}
