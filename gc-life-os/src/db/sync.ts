import type { SupabaseClient, Session } from '@supabase/supabase-js';
import { ALL_COLLECTIONS, LOCAL_ONLY, db, onLocalWrite, table, type Rec } from './db';
import { local } from '../lib/local';

/**
 * Sincronização entre aparelhos via Supabase.
 * Tabela única public.gc_records (user_id, collection, id, data jsonb) protegida por RLS:
 * cada usuário só lê e grava as próprias linhas. Conflitos: vence a alteração mais recente.
 */
const ENV_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
const ENV_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';

export const supabaseConfig = () => ({
  url: local.get('supabaseUrl') || ENV_URL,
  key: local.get('supabaseKey') || ENV_KEY,
});
export const cloudConfigured = () => {
  const c = supabaseConfig();
  return !!(c.url && c.key);
};

let client: SupabaseClient | null = null;
let clientKey = '';
export async function getClient(): Promise<SupabaseClient | null> {
  const { url, key } = supabaseConfig();
  if (!url || !key) return null;
  if (client && clientKey === url + key) return client;
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gc-life-os-auth' } });
  clientKey = url + key;
  return client;
}

export type SyncState = { status: 'off' | 'idle' | 'syncing' | 'error'; lastSync?: number; error?: string; email?: string; pending?: number };
let state: SyncState = { status: 'off' };
const subs = new Set<(s: SyncState) => void>();
const emit = (s: Partial<SyncState>) => {
  state = { ...state, ...s };
  subs.forEach((f) => f(state));
};
export const subscribeSync = (f: (s: SyncState) => void) => {
  subs.add(f);
  f(state);
  return () => { subs.delete(f); };
};
export const getSyncState = () => state;

export async function getSession(): Promise<Session | null> {
  const c = await getClient();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data.session;
}

export async function signIn(email: string, password: string) {
  const c = await getClient();
  if (!c) throw new Error('Configure o endereço e a chave do Supabase primeiro.');
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(traduzErro(error.message));
  await startSync();
}
export async function signUp(email: string, password: string) {
  const c = await getClient();
  if (!c) throw new Error('Configure o endereço e a chave do Supabase primeiro.');
  const { data, error } = await c.auth.signUp({ email, password });
  if (error) throw new Error(traduzErro(error.message));
  if (data.session) await startSync();
  return !!data.session;
}
export async function sendMagicLink(email: string) {
  const c = await getClient();
  if (!c) throw new Error('Configure o endereço e a chave do Supabase primeiro.');
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href.split('#')[0], shouldCreateUser: false } });
  if (error) throw new Error(traduzErro(error.message));
}
export async function signOut() {
  const c = await getClient();
  stopSync();
  if (c) await c.auth.signOut();
  emit({ status: 'off', email: undefined });
}
function traduzErro(m: string) {
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link enviado antes de entrar.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos.';
  if (/signups not allowed|not allowed/i.test(m)) return 'Este e-mail não tem permissão para criar conta neste projeto.';
  return m;
}

const pullKey = (userId: string) => 'sync.lastPull.' + userId;

async function pendingCount() {
  let n = 0;
  for (const c of ALL_COLLECTIONS) if (!LOCAL_ONLY.includes(c)) n += await table(c).where('_dirty').equals(1).count();
  return n;
}

let running: Promise<void> | null = null;
export function syncNow(): Promise<void> {
  if (running) return running;
  running = doSync().finally(() => (running = null));
  return running;
}

async function doSync() {
  const c = await getClient();
  if (!c) return emit({ status: 'off' });
  const session = await getSession();
  if (!session) return emit({ status: 'off', email: undefined });
  if (typeof navigator !== 'undefined' && !navigator.onLine) return emit({ status: 'idle', error: 'Sem internet — os dados continuam salvos no aparelho.', pending: await pendingCount() });
  const userId = session.user.id;
  emit({ status: 'syncing', email: session.user.email, error: undefined });
  try {
    // 1) Envia alterações locais
    for (const col of ALL_COLLECTIONS) {
      if (LOCAL_ONLY.includes(col)) continue;
      const dirty = await table(col).where('_dirty').equals(1).toArray();
      for (let i = 0; i < dirty.length; i += 400) {
        const chunk = dirty.slice(i, i + 400);
        const rows = chunk.map((r) => {
          const { _dirty, ...data } = r;
          return { user_id: userId, collection: col, id: r.id, data, deleted: !!r.deleted, client_updated_at: r.updatedAt };
        });
        const { error } = await (c.from('gc_records') as any).upsert(rows, { onConflict: 'user_id,collection,id' });
        if (error) throw error;
        const t = table(col) as any;
        await (db as any).transaction('rw', t, async () => {
          for (const r of chunk) {
            const cur = await t.get(r.id);
            if (cur && cur.updatedAt === r.updatedAt) await t.update(r.id, { _dirty: 0 });
          }
        });
      }
    }
    // 2) Recebe alterações de outros aparelhos (com 10s de sobreposição por segurança)
    let since = local.get(pullKey(userId)) || '1970-01-01T00:00:00Z';
    const overlap = new Date(new Date(since).getTime() - 10000).toISOString();
    let cursor = overlap;
    let maxSeen = since;
    for (let page = 0; page < 200; page++) {
      const { data, error } = await (c.from('gc_records') as any)
        .select('collection,id,data,deleted,client_updated_at,server_updated_at')
        .gt('server_updated_at', cursor)
        .order('server_updated_at', { ascending: true })
        .limit(1000);
      if (error) throw error;
      if (!data || !data.length) break;
      for (const row of data as any[]) {
        if (!(ALL_COLLECTIONS as string[]).includes(row.collection)) continue;
        const t = table(row.collection);
        const cur = await t.get(row.id);
        const remote = { ...(row.data as Rec), id: row.id, updatedAt: Number(row.client_updated_at), deleted: row.deleted ? 1 : 0, _dirty: 0 } as Rec;
        if (!cur || remote.updatedAt > cur.updatedAt || (remote.updatedAt === cur.updatedAt && !cur._dirty)) await t.put(remote);
        if (row.server_updated_at > maxSeen) maxSeen = row.server_updated_at;
      }
      cursor = (data[data.length - 1] as any).server_updated_at;
      if (data.length < 1000) break;
    }
    local.set(pullKey(userId), maxSeen);
    emit({ status: 'idle', lastSync: Date.now(), pending: await pendingCount() });
  } catch (e: any) {
    const msg = e?.message || String(e);
    emit({
      status: 'error',
      error: /gc_records/.test(msg) && /exist|schema cache/i.test(msg)
        ? 'A tabela gc_records ainda não existe no Supabase. Rode a migração supabase/migrations/0001_gc_records.sql.'
        : msg,
    });
  }
}

let timer: ReturnType<typeof setInterval> | null = null;
let debounce: ReturnType<typeof setTimeout> | null = null;
let unsubWrite: (() => void) | null = null;
const onVisible = () => document.visibilityState === 'visible' && syncNow();
const onOnline = () => syncNow();

export async function startSync() {
  const session = await getSession();
  if (!session) return emit({ status: 'off' });
  emit({ status: 'idle', email: session.user.email });
  stopSync();
  timer = setInterval(syncNow, 60_000);
  unsubWrite = onLocalWrite(() => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(syncNow, 2500);
  });
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onOnline);
  await syncNow();
}
export function stopSync() {
  if (timer) clearInterval(timer);
  timer = null;
  unsubWrite?.();
  unsubWrite = null;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('online', onOnline);
}

export async function initSync() {
  if (!cloudConfigured()) return;
  const c = await getClient();
  c?.auth.onAuthStateChange((ev) => {
    if (ev === 'SIGNED_IN') startSync();
    if (ev === 'SIGNED_OUT') emit({ status: 'off', email: undefined });
  });
  await startSync();
}
