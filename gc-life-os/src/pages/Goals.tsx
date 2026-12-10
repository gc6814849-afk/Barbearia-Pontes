import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { patch, put, uid, useAll } from '../db/db';
import type { Area, Goal } from '../types';
import { AREAS, areaLabel } from '../types';
import { daysBetween, fmtFull, today } from '../lib/dates';
import { Bar, Check, Chips, confirmRemove, Empty, Field, PageHead, Section, Seg, Sheet, toast, useEditor } from '../ui/ui';
import { num } from '../lib/format';

export const goalProgress = (g: Goal) => {
  if (g.status === 'concluido') return 1;
  if (g.kind === 'checklist') {
    const m = g.milestones || [];
    return m.length ? m.filter((x) => x.done).length / m.length : 0;
  }
  return g.target ? Math.max(0, Math.min(1, (Number(g.current) || 0) / g.target)) : 0;
};
export const isForgotten = (g: Goal) => g.status === 'ativo' && daysBetween(new Date(g.updatedAt).toISOString().slice(0, 10), today()) >= 30;
const HORIZON = [{ id: 'curto', label: 'Curto prazo' }, { id: 'medio', label: 'Médio prazo' }, { id: 'longo', label: 'Longo prazo' }];

export default function Goals() {
  const goals = useAll<Goal>('goals') || [];
  const ed = useEditor<Goal>();
  const [params] = useSearchParams();
  const [area, setArea] = useState<string>(() => params.get('area') || '');
  const [status, setStatus] = useState<'ativo' | 'concluido' | 'pausado'>('ativo');
  const list = goals.filter((g) => g.status === status && (!area || g.area === area));
  const forgotten = goals.filter(isForgotten);
  return (
    <div className="page">
      <PageHead title="Objetivos" back sub="Curto, médio e longo prazo — com progresso medido, não estimado." actions={<button className="icon-btn accent" aria-label="Novo objetivo" onClick={ed.create}><Plus size={22} /></button>} />
      <div className="stack">
        <Seg block value={status} onChange={setStatus} options={[{ id: 'ativo', label: 'Ativos' }, { id: 'concluido', label: 'Concluídos' }, { id: 'pausado', label: 'Pausados' }]} />
        <Chips value={area} onChange={(x: string) => setArea(x === area ? '' : x)} options={AREAS.map((a) => ({ id: a.id, label: a.label }))} />
      </div>
      {status === 'ativo' && forgotten.length > 0 && (
        <div className="notice warn section">{forgotten.length === 1 ? `"${forgotten[0].title}" está há mais de 30 dias sem atualização.` : `${forgotten.length} objetivos estão há mais de 30 dias sem atualização.`} Revise ou pause o que não faz mais sentido.</div>
      )}
      {!list.length ? (
        <div className="card section"><Empty title={status === 'ativo' ? 'Nenhum objetivo ativo' : 'Nada por aqui'} text="Objetivos com etapas ou com um número a alcançar (ex.: guardar R$ 5.000)." action={status === 'ativo' ? <button className="btn btn-primary" onClick={ed.create}>Criar objetivo</button> : undefined} /></div>
      ) : (
        HORIZON.map((h) => {
          const items = list.filter((g) => g.horizon === h.id);
          if (!items.length) return null;
          return (
            <Section key={h.id} title={h.label}>
              <div className="stack">{items.map((g) => <GoalCard key={g.id} g={g} onEdit={() => ed.edit(g)} />)}</div>
            </Section>
          );
        })
      )}
      <GoalSheet open={ed.open} onClose={ed.close} goal={ed.rec} />
    </div>
  );
}

export function GoalCard({ g, onEdit }: { g: Goal; onEdit: () => void }) {
  const p = goalProgress(g);
  const [val, setVal] = useState('');
  return (
    <div className="card stack-sm">
      <button className="row-between" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={onEdit}>
        <span><span className="strong">{g.title}</span><span className="small muted" style={{ display: 'block' }}>{areaLabel(g.area)}{g.targetDate ? ` · até ${fmtFull(g.targetDate)}` : ''}{isForgotten(g) ? ' · sem atualização há 30+ dias' : ''}</span></span>
        <span className="tnum strong">{Math.round(p * 100)}%</span>
      </button>
      <Bar value={p} tone={g.status === 'concluido' ? 'pos' : undefined} />
      {g.kind === 'checklist' && g.status !== 'concluido' && (
        <div className="stack-sm" style={{ marginTop: 4 }}>
          {(g.milestones || []).map((m) => (
            <div key={m.id} className="row small">
              <Check square checked={m.done} label={m.title} onChange={(v) => {
                const ms = (g.milestones || []).map((x) => (x.id === m.id ? { ...x, done: v } : x));
                const all = ms.length > 0 && ms.every((x) => x.done);
                patch('goals', g.id, { milestones: ms, ...(all ? { status: 'concluido', completedAt: today() } : {}) });
                if (all) toast('Objetivo concluído!');
              }} />
              <span className={m.done ? 'muted' : ''} style={{ textDecoration: m.done ? 'line-through' : undefined }}>{m.title}</span>
            </div>
          ))}
        </div>
      )}
      {g.kind === 'numeric' && g.status !== 'concluido' && (
        <div className="row small">
          <span className="muted grow">{num(g.current || 0, 2)} de {num(g.target || 0, 2)} {g.unit || ''}</span>
          <input className="input" style={{ width: 110, minHeight: 34, padding: '4px 8px' }} inputMode="decimal" placeholder="Novo valor" value={val} onChange={(e) => setVal(e.target.value)} />
          <button className="btn btn-sm" onClick={() => {
            const v = Number(val.replace(',', '.'));
            if (!isFinite(v) || val === '') return;
            const done = g.target != null && v >= g.target;
            patch('goals', g.id, { current: v, progressLog: [...(g.progressLog || []), { date: today(), value: v }], ...(done ? { status: 'concluido', completedAt: today() } : {}) });
            setVal('');
            toast(done ? 'Meta atingida!' : 'Progresso atualizado');
          }}>Atualizar</button>
        </div>
      )}
    </div>
  );
}

export function GoalSheet({ open, onClose, goal }: { open: boolean; onClose: () => void; goal: Goal | null }) {
  const [v, setV] = useState<Partial<Goal>>({});
  const [step, setStep] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setV(goal ? { ...goal } : { area: 'pessoal', horizon: 'curto', kind: 'checklist', status: 'ativo', milestones: [] }); setErr(''); setStep(''); } }, [open, goal?.id]);
  const set = (k: keyof Goal, x: any) => setV((p) => ({ ...p, [k]: x }));
  const addStep = () => { if (!step.trim()) return; set('milestones', [...(v.milestones || []), { id: uid(), title: step.trim(), done: false }]); setStep(''); };
  const save = async () => {
    if (!v.title?.trim()) return setErr('Dê um nome ao objetivo.');
    if (v.kind === 'numeric' && !v.target) return setErr('Informe o valor a alcançar.');
    await put('goals', { ...v, title: v.title.trim(), completedAt: v.status === 'concluido' ? v.completedAt || today() : undefined });
    toast(goal ? 'Objetivo atualizado' : 'Objetivo criado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Editar objetivo' : 'Novo objetivo'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>}>
      <div className="form">
        <Field label="Objetivo"><input className="input" value={v.title || ''} onChange={(e) => set('title', e.target.value)} placeholder="Ex.: Concluir o ensino médio" /></Field>
        <div className="field"><span>Área</span><Chips value={v.area || ''} onChange={(x: Area) => set('area', x)} options={AREAS.map((a) => ({ id: a.id, label: a.label }))} /></div>
        <div className="field"><span>Prazo</span><Seg block value={v.horizon || 'curto'} onChange={(x) => set('horizon', x)} options={[{ id: 'curto', label: 'Curto' }, { id: 'medio', label: 'Médio' }, { id: 'longo', label: 'Longo' }]} /></div>
        <Field label="Data-alvo (opcional)"><input className="input" type="date" value={v.targetDate || ''} onChange={(e) => set('targetDate', e.target.value || undefined)} /></Field>
        <div className="field"><span>Como medir</span><Seg block value={v.kind || 'checklist'} onChange={(x) => set('kind', x)} options={[{ id: 'checklist', label: 'Etapas' }, { id: 'numeric', label: 'Número' }]} /></div>
        {v.kind === 'checklist' ? (
          <div className="field">
            <span>Etapas</span>
            {(v.milestones || []).map((m) => (
              <div key={m.id} className="row">
                <Check square checked={m.done} label={m.title} onChange={(d) => set('milestones', v.milestones!.map((x) => (x.id === m.id ? { ...x, done: d } : x)))} />
                <input className="input grow" value={m.title} onChange={(e) => set('milestones', v.milestones!.map((x) => (x.id === m.id ? { ...x, title: e.target.value } : x)))} />
                <button className="icon-btn" aria-label="Remover etapa" onClick={() => set('milestones', v.milestones!.filter((x) => x.id !== m.id))}><Trash2 size={16} /></button>
              </div>
            ))}
            <div className="row"><input className="input grow" placeholder="Nova etapa" value={step} onChange={(e) => setStep(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addStep()} /><button className="btn" onClick={addStep}>Adicionar</button></div>
          </div>
        ) : (
          <div className="form-row-3">
            <Field label="Atual"><input className="input" type="number" value={v.current ?? ''} onChange={(e) => set('current', e.target.value === '' ? undefined : Number(e.target.value))} /></Field>
            <Field label="Meta"><input className="input" type="number" value={v.target ?? ''} onChange={(e) => set('target', e.target.value === '' ? undefined : Number(e.target.value))} /></Field>
            <Field label="Unidade"><input className="input" value={v.unit || ''} onChange={(e) => set('unit', e.target.value)} placeholder="R$, kg…" /></Field>
          </div>
        )}
        <Field label="Por que isso importa?"><textarea className="textarea" value={v.why || ''} onChange={(e) => set('why', e.target.value)} /></Field>
        <div className="field"><span>Situação</span><Seg block value={v.status || 'ativo'} onChange={(x) => set('status', x)} options={[{ id: 'ativo', label: 'Ativo' }, { id: 'pausado', label: 'Pausado' }, { id: 'concluido', label: 'Concluído' }]} /></div>
        {err && <div className="notice neg">{err}</div>}
        {goal && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmRemove('goals', goal, 'este objetivo')) onClose(); }}>Excluir objetivo</button>}
      </div>
    </Sheet>
  );
}
