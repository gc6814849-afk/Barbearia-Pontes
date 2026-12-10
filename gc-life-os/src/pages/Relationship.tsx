import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarHeart, Gift, Heart, MapPin, NotebookPen, PiggyBank, Plus, Sparkles, Star } from 'lucide-react';
import { patch, put, useAll, useDoc, type Rec } from '../db/db';
import type { Profile } from '../types';
import { fmtFull, fmtShort, today, ymd } from '../lib/dates';
import { coupleDates, span } from '../lib/couple';
import { money, num, sum } from '../lib/format';
import { Bar, Check, Chips, Empty, Field, Item, MoneyInput, PageHead, RecordSheet, Section, Sheet, toast, useEditor, type FieldDef } from '../ui/ui';

type Kind = 'encontro' | 'presente' | 'surpresa' | 'momento' | 'lugar' | 'meta' | 'nota' | 'atitude';
type Tab = 'inicio' | 'planos' | 'momentos' | 'metas' | 'noivo';

const REFLECTIONS = [
  'O que ela me contou esta semana que eu posso perguntar de novo, com atenção?',
  'Quando foi a última vez que eu a elogiei por algo que ela fez, e não só pela aparência?',
  'Existe algo que eu prometi e ainda não cumpri?',
  'Que tarefa eu posso assumir para aliviar a semana dela?',
  'Como eu reajo quando discordamos? Ouço até o fim antes de responder?',
  'Que sonho dela eu posso ajudar a acontecer este ano?',
  'Estou orando por ela e com ela?',
  'Que momento simples nós dois gostamos e que eu posso repetir?',
  'Tenho dado atenção sem o celular na mão quando estamos juntos?',
  'O que eu admiro nela e ainda não falei em voz alta?',
];

export default function Relationship() {
  const nav = useNavigate();
  const profile = useDoc<Profile>('profile');
  const recs = useAll('couple', (a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt) || [];
  const [tab, setTab] = useState<Tab>('inicio');
  const [edit, setEdit] = useState<{ kind: Kind; rec?: Rec } | null>(null);
  const name = profile?.partnerName;
  const of = (k: Kind) => recs.filter((r) => r.kind === k);
  const dates = coupleDates(profile);
  const missing = !name || (!profile?.datingStart && !profile?.datingDay);
  const add = (kind: Kind) => setEdit({ kind });
  const open = (rec: Rec) => setEdit({ kind: rec.kind, rec });

  return (
    <div className="page">
      <PageHead title={name ? `Eu e ${name}` : 'Relacionamento'} back />
      <div className="seg" style={{ width: '100%' }}>
        {([['inicio', 'Início'], ['planos', 'Planos'], ['momentos', 'Momentos'], ['metas', 'Metas'], ['noivo', 'Ser melhor']] as [Tab, string][]).map(([id, l]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>

      {tab === 'inicio' && (
        <>
          {missing && <div className="notice accent section small"><span>Complete o nome e as datas do casal em <button className="link" onClick={() => nav('/perfil')}>Perfil › Relacionamento</button> para ver o contador e as próximas datas.</span></div>}
          {profile?.datingStart && (
            <div className="card section love-card">
              <Heart size={22} fill="currentColor" />
              <div className="stack-sm">
                <span className="small" style={{ opacity: .85 }}>Juntos há</span>
                <span style={{ fontSize: 24, fontWeight: 650, letterSpacing: '-0.02em' }}>{span(profile.datingStart)}</span>
                <span className="small" style={{ opacity: .85 }}>{num(ymd(profile.datingStart).totalDays)} dias desde {fmtFull(profile.datingStart)}{profile.engagementDate ? ` · noivos há ${span(profile.engagementDate)}` : ''}</span>
              </div>
            </div>
          )}
          {dates.length > 0 && (
            <Section title="Próximas datas">
              <div className="group">{dates.map((d) => <Item key={d.key} icon={<CalendarHeart size={16} />} iconClass="ico-accent" title={d.label} sub={fmtFull(d.date)} value={d.days === 0 ? 'hoje' : d.days === 1 ? 'amanhã' : `em ${d.days} dias`} />)}</div>
            </Section>
          )}
          <Section title="Próximos encontros" action={<button className="link" onClick={() => add('encontro')}>Planejar</button>}>
            {of('encontro').filter((r) => !r.done).length ? <div className="group">{of('encontro').filter((r) => !r.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map((r) => <Item key={r.id} icon={<CalendarHeart size={16} />} title={r.title} sub={[r.date ? fmtFull(r.date) + (r.time ? ' às ' + r.time : '') : 'sem data', r.place, r.budget ? money(r.budget) : ''].filter(Boolean).join(' · ')} onClick={() => open(r)} chevron />)}</div> : <p className="small muted">Nenhum encontro planejado.</p>}
          </Section>
          <Section title="Sobre ela" action={<button className="link" onClick={() => add('nota')}>Anotar</button>}>
            {of('nota').length ? <div className="group">{of('nota').map((r) => <Item key={r.id} icon={<NotebookPen size={16} />} title={r.title} sub={r.body} onClick={() => open(r)} chevron />)}</div> : <p className="small muted">Gostos, tamanhos, comidas preferidas, coisas que ela mencionou querer…</p>}
          </Section>
        </>
      )}

      {tab === 'planos' && (
        <>
          <List title="Encontros" kind="encontro" recs={of('encontro')} onAdd={add} onOpen={open} icon={<CalendarHeart size={16} />} sub={(r) => [r.date ? fmtFull(r.date) : 'sem data', r.place, r.budget ? money(r.budget) : ''].filter(Boolean).join(' · ')} />
          <List title="Surpresas" kind="surpresa" recs={of('surpresa')} onAdd={add} onOpen={open} icon={<Sparkles size={16} />} sub={(r) => [r.date ? fmtFull(r.date) : '', r.notes].filter(Boolean).join(' · ')} />
          <List title="Presentes" kind="presente" recs={of('presente')} onAdd={add} onOpen={open} icon={<Gift size={16} />} sub={(r) => [r.done ? `dado em ${r.date ? fmtShort(r.date) : '—'}` : 'ideia', r.occasion, r.price ? money(r.price) : ''].filter(Boolean).join(' · ')} />
          <List title="Lugares" kind="lugar" recs={of('lugar')} onAdd={add} onOpen={open} icon={<MapPin size={16} />} sub={(r) => [r.done ? 'já fomos' : 'quero ir', r.city, r.notes].filter(Boolean).join(' · ')} />
        </>
      )}

      {tab === 'momentos' && (
        <>
          <div className="row-between section"><span className="small muted">{of('momento').length} momentos guardados</span><button className="btn btn-sm btn-primary" onClick={() => add('momento')}><Plus size={14} />Momento</button></div>
          {of('momento').length ? <div className="stack mt">{of('momento').map((r) => (
            <button key={r.id} className="card stack-sm" style={{ textAlign: 'left', cursor: 'pointer', width: '100%', font: 'inherit', color: 'inherit' }} onClick={() => open(r)}>
              <span className="xs muted">{fmtFull(r.date)}{r.place ? ' · ' + r.place : ''}</span>
              <span className="strong">{r.title}</span>
              {r.body && <span className="small ink-2 clamp-2">{r.body}</span>}
              {r.photo && <a className="link small" href={r.photo} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Ver foto</a>}
            </button>
          ))}</div> : <div className="card mt"><Empty title="Nenhum momento ainda" text="Guarde aqui os dias que vocês querem lembrar." /></div>}
        </>
      )}

      {tab === 'metas' && <CoupleGoals goals={of('meta')} onAdd={() => add('meta')} onOpen={open} />}

      {tab === 'noivo' && (
        <>
          <div className="card section stack-sm">
            <span className="strong">Como posso ser um noivo melhor?</span>
            <span className="small ink-2">Sem nota e sem competição: um espaço para refletir, decidir uma atitude e lembrar do que já fez.</span>
          </div>
          <Section title="Perguntas para refletir">
            <div className="group">{REFLECTIONS.map((q, i) => <Item key={i} title={<span className="small">{q}</span>} onClick={() => setEdit({ kind: 'atitude', rec: { reflection: q, type: 'intencao', date: today() } as any })} right={<span className="link small">Responder</span>} />)}</div>
          </Section>
          <Section title="Minhas atitudes" action={<button className="link" onClick={() => add('atitude')}>Nova</button>}>
            {of('atitude').length ? <div className="group">{of('atitude').map((r) => (
              <div key={r.id} className={`item ${r.done ? 'done' : ''}`}>
                <Check checked={!!r.done} label={r.title} onChange={(v) => patch('couple', r.id, { done: v, doneAt: v ? today() : null })} />
                <button className="grow" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', color: 'inherit', cursor: 'pointer', minWidth: 0 }} onClick={() => open(r)}>
                  <span className="t" style={{ display: 'block' }}>{r.title}</span>
                  <span className="s">{[r.done ? `feito em ${fmtShort(r.doneAt || r.date)}` : 'a fazer', r.reflection].filter(Boolean).join(' · ')}</span>
                </button>
              </div>
            ))}</div> : <p className="small muted">Escolha uma pergunta acima ou escreva uma atitude que quer praticar.</p>}
          </Section>
        </>
      )}

      <CoupleSheet edit={edit} onClose={() => setEdit(null)} name={name} />
    </div>
  );
}

function List({ title, kind, recs, onAdd, onOpen, icon, sub }: { title: string; kind: Kind; recs: Rec[]; onAdd: (k: Kind) => void; onOpen: (r: Rec) => void; icon: ReactNode; sub: (r: Rec) => string }) {
  const sorted = [...recs].sort((a, b) => Number(!!a.done) - Number(!!b.done));
  return (
    <Section title={title} action={<button className="link" onClick={() => onAdd(kind)}>Adicionar</button>}>
      {sorted.length ? <div className="group">{sorted.map((r) => <Item key={r.id} icon={icon} title={r.title} sub={sub(r)} done={kind !== 'presente' && kind !== 'lugar' && !!r.done} onClick={() => onOpen(r)} chevron />)}</div> : <p className="small muted">Nada por aqui ainda.</p>}
    </Section>
  );
}

function CoupleGoals({ goals, onAdd, onOpen }: { goals: Rec[]; onAdd: () => void; onOpen: (r: Rec) => void }) {
  const [contrib, setContrib] = useState<Rec | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [who, setWho] = useState('juntos');
  return (
    <>
      <div className="row-between section"><span className="small muted">Sonhos e economias de vocês dois. O dinheiro daqui não entra nas suas finanças pessoais.</span></div>
      <button className="btn btn-primary mt" onClick={onAdd}><Plus size={16} />Nova meta do casal</button>
      {goals.length ? <div className="stack mt">{goals.map((g) => {
        const saved = sum((g.contributions || []).map((c: any) => Number(c.amount) || 0));
        return (
          <div key={g.id} className="card stack-sm">
            <button className="row-between" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', color: 'inherit', width: '100%' }} onClick={() => onOpen(g)}>
              <span className="row" style={{ gap: 8 }}>{g.done ? <Star size={16} color="var(--accent)" fill="var(--accent)" /> : <PiggyBank size={16} />}<span className="strong">{g.title}</span></span>
              <span className="small muted">{g.date ? 'até ' + fmtShort(g.date) : ''}</span>
            </button>
            {g.target ? <><div className="row-between small"><span className="tnum">{money(saved)} de {money(g.target)}</span><span className="muted">{Math.round((saved / g.target) * 100)}%</span></div><Bar value={saved / g.target} /></> : saved ? <span className="small tnum">{money(saved)} guardados</span> : null}
            {g.notes && <span className="small ink-2">{g.notes}</span>}
            {!g.done && <button className="btn btn-sm" onClick={() => { setContrib(g); setAmount(null); setWho('juntos'); }}><Plus size={14} />Registrar valor guardado</button>}
          </div>
        );
      })}</div> : <div className="card mt"><Empty title="Nenhuma meta do casal" text="Casamento, viagem, mobília da casa, reserva para o casamento…" /></div>}
      <Sheet open={!!contrib} onClose={() => setContrib(null)} title={`Guardar para ${contrib?.title || ''}`} action={<button className="btn btn-primary btn-sm" disabled={!amount} onClick={async () => { await patch('couple', contrib!.id, { contributions: [...(contrib!.contributions || []), { date: today(), amount, who }] }); toast('Valor registrado'); setContrib(null); }}>Salvar</button>}>
        <div className="form">
          <Field label="Valor"><MoneyInput value={amount} onChange={setAmount} autoFocus /></Field>
          <div className="field"><span>Quem guardou</span><Chips value={who} onChange={setWho} options={[{ id: 'eu', label: 'Eu' }, { id: 'ela', label: 'Ela' }, { id: 'juntos', label: 'Juntos' }]} /></div>
          {contrib?.contributions?.length ? <div className="group">{[...contrib.contributions].reverse().map((c: any, i: number) => <Item key={i} title={money(c.amount)} sub={`${fmtFull(c.date)} · ${c.who}`} />)}</div> : null}
        </div>
      </Sheet>
    </>
  );
}

const FIELDS: Record<Kind, { title: string; fields: FieldDef[] }> = {
  encontro: { title: 'Encontro', fields: [{ key: 'title', label: 'O quê', type: 'text', required: true, placeholder: 'Jantar, cinema, piquenique…' }, { key: 'date', label: 'Data', type: 'date' }, { key: 'time', label: 'Horário', type: 'time' }, { key: 'place', label: 'Onde', type: 'text' }, { key: 'budget', label: 'Orçamento', type: 'money' }, { key: 'notes', label: 'Detalhes', type: 'textarea' }, { key: 'done', label: 'Já aconteceu', type: 'switch' }] },
  surpresa: { title: 'Surpresa', fields: [{ key: 'title', label: 'Ideia', type: 'text', required: true }, { key: 'date', label: 'Quando', type: 'date' }, { key: 'notes', label: 'Como fazer', type: 'textarea' }, { key: 'done', label: 'Já fiz', type: 'switch' }] },
  presente: { title: 'Presente', fields: [{ key: 'title', label: 'Presente', type: 'text', required: true }, { key: 'occasion', label: 'Ocasião', type: 'text', placeholder: 'Aniversário, Natal, sem motivo…' }, { key: 'price', label: 'Valor', type: 'money' }, { key: 'link', label: 'Link', type: 'url' }, { key: 'done', label: 'Já dei', type: 'switch' }, { key: 'date', label: 'Data em que dei', type: 'date' }, { key: 'notes', label: 'Observações', type: 'textarea' }] },
  momento: { title: 'Momento', fields: [{ key: 'title', label: 'Título', type: 'text', required: true }, { key: 'date', label: 'Data', type: 'date', required: true }, { key: 'place', label: 'Onde', type: 'text' }, { key: 'body', label: 'O que aconteceu', type: 'textarea' }, { key: 'photo', label: 'Link da foto (Google Fotos, iCloud…)', type: 'url' }] },
  lugar: { title: 'Lugar', fields: [{ key: 'title', label: 'Lugar', type: 'text', required: true }, { key: 'city', label: 'Cidade', type: 'text' }, { key: 'done', label: 'Já fomos', type: 'switch' }, { key: 'date', label: 'Quando fomos', type: 'date' }, { key: 'notes', label: 'Observações', type: 'textarea' }] },
  meta: { title: 'Meta do casal', fields: [{ key: 'title', label: 'Meta', type: 'text', required: true }, { key: 'target', label: 'Valor necessário (se houver)', type: 'money' }, { key: 'date', label: 'Prazo', type: 'date' }, { key: 'notes', label: 'Detalhes', type: 'textarea' }, { key: 'done', label: 'Concluída', type: 'switch' }] },
  nota: { title: 'Anotação', fields: [{ key: 'title', label: 'Assunto', type: 'text', required: true, placeholder: 'Comida preferida, tamanho de anel…' }, { key: 'body', label: 'Anotação', type: 'textarea' }] },
  atitude: { title: 'Atitude', fields: [{ key: 'title', label: 'O que vou fazer', type: 'text', required: true }, { key: 'reflection', label: 'Pergunta ou motivo', type: 'text' }, { key: 'notes', label: 'Como foi / o que aprendi', type: 'textarea' }, { key: 'done', label: 'Já pratiquei', type: 'switch' }] },
};

function CoupleSheet({ edit, onClose, name }: { edit: { kind: Kind; rec?: Rec } | null; onClose: () => void; name?: string }) {
  const nav = useNavigate();
  if (!edit) return null;
  const cfg = FIELDS[edit.kind];
  const isNew = !edit.rec?.id;
  return (
    <RecordSheet open onClose={onClose} collection="couple" title={isNew ? `Novo: ${cfg.title.toLowerCase()}` : cfg.title} fields={cfg.fields}
      initial={isNew ? null : edit.rec} defaults={{ kind: edit.kind, date: edit.kind === 'momento' || edit.kind === 'atitude' ? today() : undefined, ...(isNew ? edit.rec : {}) }} what="este registro"
      extra={(v) => edit.kind === 'encontro' && v.date && !isNew ? (
        <button className="btn btn-sm" onClick={async () => { await put('events', { title: `${v.title}${name ? ' com ' + name : ''}`, date: v.date, start: v.time || undefined, location: v.place, category: 'Relacionamento' }); toast('Adicionado à agenda', { label: 'Ver', run: () => nav('/agenda') }); }}>Adicionar à agenda</button>
      ) : null} />
  );
}
