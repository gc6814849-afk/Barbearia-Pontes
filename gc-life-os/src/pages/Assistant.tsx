import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUp, CalendarPlus, Check, History, KeyRound, Plus, Square, Trash2 } from 'lucide-react';
import { getOne, put, patch, remove, useAll, useDoc, type Rec } from '../db/db';
import { local } from '../lib/local';
import { fmtShort } from '../lib/dates';
import { loadAssistantData } from '../lib/assistantData';
import { localAnswer, SUGGESTIONS, type LocalAnswer } from '../lib/assistantLocal';
import type { TaskProposal } from '../lib/assistantAI';
import { confirmDialog, Empty, Item, PageHead, Seg, Sheet, toast } from '../ui/ui';

type Mode = 'local' | 'ia';
interface Shown { role: 'me' | 'ai'; text: string; links?: LocalAnswer['links']; proposals?: (TaskProposal & { added?: boolean })[]; error?: boolean; mode?: Mode; at: number }
interface Chat extends Rec { title: string; items: Shown[]; api: any[] }


/** Negrito com **texto** e quebras de linha; nada de HTML vindo da resposta. */
function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) out.push(<strong key={i}>{part.slice(2, -2)}</strong>);
    else if (part) out.push(<span key={i}>{part.replace(/^#{1,4} /gm, '').replace(/^[-*] /gm, '• ')}</span>);
  });
  return <>{out}</>;
}

export default function Assistant() {
  const nav = useNavigate();
  const profile = useDoc('profile');
  const chats = (useAll<Chat>('aiChats') || []).sort((a, b) => b.updatedAt - a.updatedAt);
  const hasKey = !!local.get('anthropicKey');
  const [mode, setModeS] = useState<Mode>(() => (local.get('assistantMode') === 'ia' && local.get('anthropicKey') ? 'ia' : 'local'));
  const setMode = (m: Mode) => { setModeS(m); local.set('assistantMode', m); };
  const [chatId, setChatId] = useState<string | null>(null);
  const [items, setItems] = useState<Shown[]>([]);
  const [api, setApi] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState('');
  const [tool, setTool] = useState('');
  const [hist, setHist] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [items.length, live, tool]);
  useEffect(() => () => abort.current?.abort(), []);

  const persist = async (next: Shown[], nextApi: any[]) => {
    const title = next.find((x) => x.role === 'me')?.text.slice(0, 60) || 'Conversa';
    if (chatId) await patch('aiChats', chatId, { items: next, api: nextApi, title });
    else { const r = await put('aiChats', { title, items: next, api: nextApi }); setChatId(r.id); }
  };

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setQ('');
    const mine: Shown = { role: 'me', text, at: Date.now(), mode };
    let shown = [...items, mine];
    setItems(shown);
    setBusy(true);
    try {
      if (mode === 'local') {
        const a = await localAnswer(text, await loadAssistantData());
        shown = [...shown, { role: 'ai', text: a.text, links: a.links, at: Date.now(), mode }];
        setItems(shown);
        await persist(shown, api);
      } else {
        const key = local.get('anthropicKey');
        if (!key) throw new Error('sem chave');
        const { runAssistant, toolLabel } = await import('../lib/assistantAI');
        abort.current = new AbortController();
        const r = await runAssistant({ apiKey: key, history: api, question: text, name: profile?.name, signal: abort.current.signal, onText: setLive, onTool: (n) => setTool(toolLabel(n)) });
        const body = r.stop === 'refusal' ? (r.text ? r.text + '\n\n' : '') + 'A IA não respondeu a esta pergunta. Tente reformular.' : r.text || 'Sem resposta.';
        shown = [...shown, { role: 'ai', text: body, proposals: r.proposals, at: Date.now(), mode }];
        setItems(shown);
        setApi(r.messages);
        await persist(shown, r.messages);
      }
    } catch (e) {
      const { describeError } = await import('../lib/assistantAI');
      const msg = (e as Error)?.message === 'sem chave' ? 'Adicione sua chave da Anthropic em Perfil › GC Assistente para usar o modo IA.' : await describeError(e);
      shown = [...shown, { role: 'ai', text: msg, error: true, at: Date.now(), mode }];
      setItems(shown);
      await persist(shown, api);
    } finally {
      setBusy(false); setLive(''); setTool(''); abort.current = null;
    }
  };

  const addTask = async (i: number, p: TaskProposal) => {
    const ok = await confirmDialog({ title: 'Adicionar à agenda?', message: `${p.title}${p.due ? ` · ${fmtShort(p.due)}` : ''}${p.dueTime ? ` às ${p.dueTime}` : ''}`, ok: 'Adicionar' });
    if (!ok) return;
    const t = await put('tasks', { title: p.title, due: p.due, dueTime: p.dueTime, notes: p.notes, category: 'Pessoal', done: false });
    const next = items.map((m, k) => (k === i ? { ...m, proposals: m.proposals?.map((x) => (x.id === p.id ? { ...x, added: true } : x)) } : m));
    setItems(next);
    await persist(next, api);
    toast('Tarefa adicionada', { label: 'Desfazer', run: async () => { await remove('tasks', t.id); } });
  };

  const open = async (id: string) => {
    const c = await getOne<Chat>('aiChats', id);
    if (!c) return;
    setChatId(c.id); setItems(c.items || []); setApi(c.api || []); setHist(false);
  };
  const fresh = () => { abort.current?.abort(); setChatId(null); setItems([]); setApi([]); setHist(false); setTimeout(() => taRef.current?.focus(), 50); };
  const del = async (c: Chat) => {
    if (!(await confirmDialog({ title: 'Excluir conversa?', message: 'Ela vai para a lixeira e pode ser restaurada.', ok: 'Excluir', danger: true }))) return;
    await remove('aiChats', c.id);
    if (c.id === chatId) fresh();
    toast('Conversa na lixeira');
  };

  return (
    <div className="page" style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <PageHead title="GC Assistente" sub="Responde só com os seus registros" back actions={<>
        <button className="icon-btn" aria-label="Conversas anteriores" onClick={() => setHist(true)}><History size={19} /></button>
        <button className="icon-btn" aria-label="Nova conversa" onClick={fresh}><Plus size={20} /></button>
      </>} />

      <Seg block value={mode} onChange={(m) => (m === 'ia' && !hasKey ? nav('/perfil?ia=1') : setMode(m))} options={[{ id: 'local', label: 'Local' }, { id: 'ia', label: hasKey ? 'IA (Claude)' : 'IA · adicionar chave' }]} />
      <p className="xs muted mt" style={{ marginBottom: 0 }}>
        {mode === 'local'
          ? 'Modo local: as respostas são calculadas no aparelho. Nada sai daqui.'
          : 'Modo IA: sua pergunta e os dados que a IA consultar são enviados à Anthropic com a sua chave. Ela só lê: não altera, paga nem apaga nada. O Diário nunca é enviado.'}
      </p>

      <div className="chat section" style={{ flex: 1 }}>
        {!items.length && (
          <div className="stack">
            <div className="card stack-sm">
              <span className="strong">Pergunte sobre a sua vida no app</span>
              <span className="small muted">Dinheiro, agenda, hábitos, estudos, treinos, sono, relacionamento, vida espiritual e projetos. Sem registro, sem resposta inventada.</span>
            </div>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}
            </div>
          </div>
        )}
        {items.map((m, i) => (
          <div key={i} className={`msg ${m.role}`} style={m.error ? { borderColor: 'var(--neg)' } : undefined}>
            <Rich text={m.text} />
            {m.links?.length ? <div className="row" style={{ gap: 12, marginTop: 6, flexWrap: 'wrap' }}>{m.links.map((l) => <button key={l.to} className="link" onClick={() => nav(l.to)}>{l.label}</button>)}</div> : null}
            {m.proposals?.map((p) => (
              <div key={p.id} className="card-flat row-between" style={{ marginTop: 8, gap: 10, whiteSpace: 'normal' }}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="strong" style={{ display: 'block' }}>{p.title}</span>
                  <span className="xs muted">{[p.due ? fmtShort(p.due) : 'Sem data', p.dueTime].filter(Boolean).join(' às ')}{p.notes ? ` · ${p.notes}` : ''}</span>
                </span>
                {p.added ? <span className="small pos row" style={{ gap: 4 }}><Check size={15} />Adicionada</span> : <button className="btn btn-sm btn-primary" onClick={() => addTask(i, p)}><CalendarPlus size={15} />Adicionar</button>}
              </div>
            ))}
            {m.role === 'ai' && m.mode === 'ia' && !m.error ? <div className="xs muted" style={{ marginTop: 6 }}>Claude</div> : null}
          </div>
        ))}
        {busy && (
          <div className="msg ai" aria-live="polite">
            {live ? <Rich text={live} /> : <span className="muted">{tool ? `Consultando ${tool.toLowerCase()}…` : 'Pensando…'}</span>}
            {live && tool ? <div className="xs muted" style={{ marginTop: 6 }}>Consultando {tool.toLowerCase()}…</div> : null}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <textarea ref={taRef} className="textarea grow" rows={1} placeholder={mode === 'ia' ? 'Pergunte qualquer coisa…' : 'Ex.: quanto posso gastar?'} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q); } }} style={{ minHeight: 46, maxHeight: 140, resize: 'none' }} aria-label="Pergunta" />
        {busy && mode === 'ia'
          ? <button type="button" className="btn btn-ink" aria-label="Parar" onClick={() => abort.current?.abort()} style={{ width: 46, padding: 0 }}><Square size={16} /></button>
          : <button type="submit" className="btn btn-primary" aria-label="Enviar" disabled={!q.trim() || busy} style={{ width: 46, padding: 0 }}><ArrowUp size={19} /></button>}
      </form>

      <Sheet open={hist} onClose={() => setHist(false)} title="Conversas" action={<button className="btn btn-sm btn-primary" onClick={fresh}><Plus size={15} />Nova</button>}>
        {chats.length ? (
          <div className="group">
            {chats.map((c) => (
              <Item key={c.id} title={c.title} sub={`${new Date(c.updatedAt).toLocaleDateString('pt-BR')} · ${(c.items || []).filter((x) => x.role === 'me').length} perguntas`} onClick={() => open(c.id)}
                right={<button className="icon-btn" aria-label={`Excluir conversa ${c.title}`} onClick={(e) => { e.stopPropagation(); del(c); }}><Trash2 size={16} /></button>} />
            ))}
          </div>
        ) : <Empty title="Nenhuma conversa ainda" text="As conversas ficam salvas neste aparelho e na sua nuvem, se estiver conectada." />}
        {!hasKey && <button className="btn btn-block mt" onClick={() => nav('/perfil?ia=1')}><KeyRound size={16} />Adicionar chave da IA</button>}
      </Sheet>
    </div>
  );
}
