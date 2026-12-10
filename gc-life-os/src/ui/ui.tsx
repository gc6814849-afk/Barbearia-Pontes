import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LayoutGrid, Search, X, Check as CheckIcon, Star } from 'lucide-react';
import { put, remove, type Collection, type Rec } from '../db/db';
import { parseNum } from '../lib/format';

// ---------- Pequeno store global ----------
function createStore<T>(initial: T) {
  let v = initial;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => { v = n; subs.forEach((f) => f()); },
    subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f); },
  };
}
const useStore = <T,>(s: ReturnType<typeof createStore<T>>) => useSyncExternalStore(s.subscribe, s.get, s.get);

// ---------- Toast ----------
type ToastT = { id: number; msg: string; action?: { label: string; run: () => void } };
const toasts = createStore<ToastT[]>([]);
export function toast(msg: string, action?: ToastT['action']) {
  const id = Date.now() + Math.random();
  toasts.set([...toasts.get(), { id, msg, action }]);
  setTimeout(() => toasts.set(toasts.get().filter((t) => t.id !== id)), action ? 5000 : 2600);
}
export function ToastHost() {
  const list = useStore(toasts);
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {list.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.msg}</span>
          {t.action && <button onClick={() => { t.action!.run(); toasts.set(toasts.get().filter((x) => x.id !== t.id)); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

// ---------- Confirmação ----------
type ConfirmT = { title: string; message?: string; ok?: string; danger?: boolean; resolve: (v: boolean) => void } | null;
const confirmStore = createStore<ConfirmT>(null);
export const confirmDialog = (o: { title: string; message?: string; ok?: string; danger?: boolean }) =>
  new Promise<boolean>((resolve) => confirmStore.set({ ...o, resolve }));
export function ConfirmHost() {
  const c = useStore(confirmStore);
  if (!c) return null;
  const close = (v: boolean) => { c.resolve(v); confirmStore.set(null); };
  return createPortal(
    <div className="overlay" onClick={() => close(false)} role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="sheet" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-body stack">
          <h3 style={{ fontSize: 18 }}>{c.title}</h3>
          {c.message && <p className="ink-2">{c.message}</p>}
          <div className="grid-2 mt">
            <button className="btn" onClick={() => close(false)}>Cancelar</button>
            <button className={c.danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => close(true)} autoFocus>{c.ok || 'Confirmar'}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Exclui com confirmação e oferece desfazer (o item fica na lixeira). */
export async function confirmRemove(c: Collection, rec: Rec, what = 'este item') {
  const ok = await confirmDialog({ title: `Excluir ${what}?`, message: 'Ele vai para a lixeira em Perfil → Lixeira, onde pode ser restaurado.', ok: 'Excluir', danger: true });
  if (!ok) return false;
  await remove(c, rec.id);
  toast('Excluído', { label: 'Desfazer', run: () => put(c, { ...rec }) });
  return true;
}

// ---------- Sheet (modal) ----------
export function Sheet({ open, onClose, title, children, action, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; action?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet" style={wide ? { maxWidth: 860 } : undefined}>
        <div className="grabber" />
        <div className="sheet-head">
          <button className="btn btn-ghost btn-sm l" onClick={onClose}>Fechar</button>
          <h3>{title}</h3>
          <div className="r">{action}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// ---------- Cabeçalho de página ----------
export function PageHead({ title, sub, back, actions, main }: { title: string; sub?: ReactNode; back?: string | boolean; actions?: ReactNode; main?: boolean }) {
  const nav = useNavigate();
  return (
    <>
      <div className="topbar">
        {back ? (
          <button className="back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}><ChevronLeft size={20} />Voltar</button>
        ) : main ? (
          <button className="icon-btn" aria-label="Central de ferramentas" onClick={() => nav('/ferramentas')}><LayoutGrid size={21} /></button>
        ) : <span />}
        <div className="row" style={{ gap: 2 }}>
          {main && <button className="icon-btn" aria-label="Buscar" onClick={() => nav('/busca')}><Search size={21} /></button>}
          {actions}
        </div>
      </div>
      <div className="page-head">
        <div className="grow">
          <h1 className="lt">{title}</h1>
          {sub && <div className="lt-sub">{sub}</div>}
        </div>
      </div>
    </>
  );
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'section ' + (className || '')}>
      {(title || action) && <div className="section-h"><h2>{title}</h2>{action}</div>}
      {children}
    </section>
  );
}
export const LinkBtn = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button className="link" onClick={onClick}>{children}</button>;

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="t">{title}</div>
      {text && <div className="small">{text}</div>}
      {action}
    </div>
  );
}

export function Item({ icon, iconClass, title, sub, value, onClick, chevron, right, done, className }: { icon?: ReactNode; iconClass?: string; title: ReactNode; sub?: ReactNode; value?: ReactNode; onClick?: () => void; chevron?: boolean; right?: ReactNode; done?: boolean; className?: string }) {
  const Tag: any = onClick ? 'button' : 'div';
  return (
    <Tag className={`item ${icon ? 'has-icon' : ''} ${onClick ? '' : 'static'} ${done ? 'done' : ''} ${className || ''}`} onClick={onClick}>
      {icon && <span className={'ico ' + (iconClass || '')}>{icon}</span>}
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="t" style={{ display: 'block' }}>{title}</span>
        {sub && <span className="s" style={{ display: 'block' }}>{sub}</span>}
      </span>
      {value != null && <span className="v">{value}</span>}
      {right}
      {chevron && <ChevronRight size={18} className="chev" />}
    </Tag>
  );
}

export function Check({ checked, onChange, label, square, lg }: { checked: boolean; onChange: (v: boolean) => void; label: string; square?: boolean; lg?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} className={`check ${square ? 'square' : ''} ${lg ? 'lg' : ''}`} onClick={(e) => { e.stopPropagation(); onChange(!checked); }}>
      <Check2 />
    </button>
  );
}
const Check2 = () => <CheckIcon size={15} strokeWidth={3} />;

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export function Seg<T extends string>({ value, onChange, options, block }: { value: T; onChange: (v: T) => void; options: { id: T; label: ReactNode }[]; block?: boolean }) {
  return (
    <div className={'seg ' + (block ? 'seg-block' : '')} role="group">
      {options.map((o) => <button type="button" key={o.id} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}
export function Chips<T extends string>({ value, onChange, options, multi }: { value: T | T[]; onChange: (v: any) => void; options: { id: T; label: ReactNode }[]; multi?: boolean }) {
  const has = (id: T) => (Array.isArray(value) ? value.includes(id) : value === id);
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" className="chip" key={o.id} aria-pressed={has(o.id)} onClick={() => {
          if (multi) {
            const arr = (value as T[]) || [];
            onChange(has(o.id) ? arr.filter((x) => x !== o.id) : [...arr, o.id]);
          } else onChange(o.id);
        }}>{o.label}</button>
      ))}
    </div>
  );
}

export function Bar({ value, tone, thick }: { value: number; tone?: 'pos' | 'neg' | 'warn' | 'ink'; thick?: boolean }) {
  const v = Math.max(0, Math.min(1, value || 0));
  return <div className={`bar ${tone || ''} ${thick ? 'thick' : ''}`} role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${v * 100}%` }} /></div>;
}

export function Ring({ value, size = 148, stroke = 12, label, children }: { value: number | null; size?: number; stroke?: number; label?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(value ?? 0), 60); return () => clearTimeout(t); }, [value]);
  return (
    <div className="evo-ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={1} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, shown)))} />
      </svg>
      <div className="val">{children}</div>
    </div>
  );
}

export function Rating({ value, onChange, max = 5, label }: { value?: number; onChange: (v: number) => void; max?: number; label: string }) {
  return (
    <div className="row" role="radiogroup" aria-label={label} style={{ gap: 4 }}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} de ${max}`} className="icon-btn" style={{ width: 36, height: 36, color: (value || 0) >= n ? 'var(--accent)' : 'var(--line-strong)' }} onClick={() => onChange(n)}>
          <Star size={22} fill={(value || 0) >= n ? 'currentColor' : 'none'} />
        </button>
      ))}
    </div>
  );
}

// ---------- Campos ----------
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <em className="hint" style={{ fontStyle: 'normal' }}>{hint}</em>}</label>;
}
export function MoneyInput({ value, onChange, placeholder, autoFocus }: { value: number | null | undefined; onChange: (v: number | null) => void; placeholder?: string; autoFocus?: boolean }) {
  const [text, setText] = useState(value == null || (value as any) === '' ? '' : String(value).replace('.', ','));
  const last = useRef(value);
  useEffect(() => {
    if (value !== last.current) {
      setText(value == null ? '' : String(value).replace('.', ','));
      last.current = value;
    }
  }, [value]);
  return (
    <input className="input tnum" inputMode="decimal" placeholder={placeholder || '0,00'} value={text} autoFocus={autoFocus}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d,.-]/g, '');
        setText(t);
        const v = t === '' ? null : parseNum(t);
        last.current = v;
        onChange(v);
      }} />
  );
}

/** Formulário declarativo usado pelos cadastros simples. */
export type FieldDef =
  | { key: string; label: string; type: 'text' | 'textarea' | 'date' | 'time' | 'url' | 'month'; placeholder?: string; required?: boolean; hint?: string }
  | { key: string; label: string; type: 'number' | 'money'; placeholder?: string; required?: boolean; hint?: string; step?: number }
  | { key: string; label: string; type: 'select'; options: { id: string; label: string }[]; required?: boolean; hint?: string }
  | { key: string; label: string; type: 'chips'; options: { id: string; label: string }[]; multi?: boolean; hint?: string }
  | { key: string; label: string; type: 'switch'; hint?: string }
  | { key: string; label: string; type: 'rating'; hint?: string };

export function FormFields({ fields, values, set }: { fields: FieldDef[]; values: Record<string, any>; set: (k: string, v: any) => void }) {
  return (
    <>
      {fields.map((f) => {
        const v = values[f.key];
        switch (f.type) {
          case 'textarea':
            return <Field key={f.key} label={f.label} hint={f.hint}><textarea className="textarea" value={v ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} /></Field>;
          case 'money':
            return <Field key={f.key} label={f.label} hint={f.hint}><MoneyInput value={v} onChange={(x) => set(f.key, x)} placeholder={f.placeholder} /></Field>;
          case 'number':
            return <Field key={f.key} label={f.label} hint={f.hint}><input className="input tnum" type="number" inputMode="decimal" step={f.step ?? 'any'} value={v ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value === '' ? null : Number(e.target.value))} /></Field>;
          case 'select':
            return <Field key={f.key} label={f.label} hint={f.hint}><select className="select" value={v ?? ''} onChange={(e) => set(f.key, e.target.value)}>{!f.required && <option value="">—</option>}{f.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field>;
          case 'chips':
            return <div className="field" key={f.key}><span>{f.label}</span><Chips value={v ?? (f.multi ? [] : '')} onChange={(x) => set(f.key, x)} options={f.options} multi={f.multi} />{f.hint && <em className="hint" style={{ fontStyle: 'normal' }}>{f.hint}</em>}</div>;
          case 'switch':
            return <div className="row-between" key={f.key}><span className="field"><span>{f.label}</span>{f.hint && <em className="hint" style={{ fontStyle: 'normal' }}>{f.hint}</em>}</span><Switch checked={!!v} onChange={(x) => set(f.key, x)} label={f.label} /></div>;
          case 'rating':
            return <div className="field" key={f.key}><span>{f.label}</span><Rating value={v} onChange={(x) => set(f.key, x)} label={f.label} /></div>;
          default:
            return <Field key={f.key} label={f.label} hint={f.hint}><input className="input" type={f.type} value={v ?? ''} placeholder={(f as any).placeholder} onChange={(e) => set(f.key, e.target.value)} /></Field>;
        }
      })}
    </>
  );
}

/** Folha de cadastro genérica: cria, edita e exclui (com confirmação) registros de uma coleção. */
export function RecordSheet({ open, onClose, collection, title, fields, initial, defaults, what, onSaved, extra }: {
  open: boolean; onClose: () => void; collection: Collection; title: string; fields: FieldDef[]; initial?: Rec | null; defaults?: Record<string, any>; what?: string; onSaved?: (r: Rec) => void; extra?: (values: Record<string, any>, set: (k: string, v: any) => void) => ReactNode;
}) {
  const [values, setValues] = useState<Record<string, any>>({});
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setValues({ ...(defaults || {}), ...(initial || {}) }); setErr(''); } }, [open, initial?.id]);
  const set = (k: string, v: any) => setValues((p) => ({ ...p, [k]: v }));
  const save = async () => {
    const missing = fields.filter((f) => (f as any).required && (values[f.key] == null || values[f.key] === ''));
    if (missing.length) return setErr('Preencha: ' + missing.map((m) => m.label.toLowerCase()).join(', '));
    const rec = await put(collection, values);
    toast(initial ? 'Alterações salvas' : 'Adicionado');
    onSaved?.(rec);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={title} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>}>
      <div className="form">
        <FormFields fields={fields} values={values} set={set} />
        {extra?.(values, set)}
        {err && <div className="notice neg">{err}</div>}
        {initial && (
          <button className="btn btn-danger btn-block mt" onClick={async () => { if (await confirmRemove(collection, initial, what)) onClose(); }}>Excluir</button>
        )}
      </div>
    </Sheet>
  );
}

export function useToggle(init = false) {
  const [v, set] = useState(init);
  return [v, () => set(true), () => set(false), set] as const;
}
/** Estado para "abrir folha de edição com este registro (ou novo)". */
export function useEditor<T = Rec>() {
  const [state, setState] = useState<{ open: boolean; rec: T | null }>({ open: false, rec: null });
  return {
    open: state.open,
    rec: state.rec,
    create: () => setState({ open: true, rec: null }),
    edit: (r: T) => setState({ open: true, rec: r }),
    close: () => setState({ open: false, rec: null }),
  };
}

export const CloseIcon = X;

export function Stat({ k, n, d, lg, className }: { k: ReactNode; n: ReactNode; d?: ReactNode; lg?: boolean; className?: string }) {
  return <div className="stat"><span className="k">{k}</span><span className={`n ${lg ? 'lg' : ''} ${className || ''}`}>{n}</span>{d && <span className="d">{d}</span>}</div>;
}

export function Loading() {
  return <div className="empty"><span className="small">Carregando…</span></div>;
}
