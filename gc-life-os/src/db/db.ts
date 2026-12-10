import Dexie, { type Table } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';

/**
 * Banco local (IndexedDB) — fonte da verdade no dispositivo.
 * Cada coleção guarda registros com id, createdAt, updatedAt, deleted (lixeira)
 * e _dirty (alterado localmente e ainda não enviado à nuvem).
 * Para adicionar um módulo novo basta incluir uma coleção aqui: a sincronização,
 * o backup, a lixeira e a busca global passam a cobri-la automaticamente.
 */
export const COLLECTIONS = {
  profile: '',
  settings: '',
  tasks: 'due, projectId',
  events: 'date',
  routine: '',
  goals: 'area',
  habits: '',
  habitLogs: 'habitId, date',
  weights: 'date',
  meals: 'date',
  foods: 'name',
  water: 'date',
  menus: '',
  shopping: '',
  nutritionPlan: '',
  workoutPlans: '',
  workoutSessions: 'date',
  cardio: 'date',
  customExercises: '',
  accounts: '',
  cards: '',
  transactions: 'date, groupId',
  bills: '',
  billPayments: 'billId, month',
  budgets: 'month',
  assets: '',
  netWorthSnapshots: 'month',
  studyTracks: '',
  subjects: 'trackId',
  studySessions: 'date, subjectId',
  studyItems: 'trackId',
  questions: 'subjectId',
  questionAttempts: 'questionId, date',
  simulados: 'trackId, date',
  flashcards: 'subjectId, due',
  studyNotes: 'subjectId',
  couple: 'kind',
  spiritual: 'kind, date',
  bibleReads: 'date',
  projects: '',
  projectEntries: 'projectId, date',
  sleep: 'date',
  journal: 'date',
  aiChats: '',
  attachments: 'parentId',
} as const;

export type Collection = keyof typeof COLLECTIONS;
export const ALL_COLLECTIONS = Object.keys(COLLECTIONS) as Collection[];
/** Coleções que nunca vão para a nuvem (arquivos binários ficam no aparelho). */
export const LOCAL_ONLY: Collection[] = ['attachments'];

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deleted?: 0 | 1;
  deletedAt?: number;
  _dirty?: 0 | 1;
}
// Registros são documentos flexíveis; cada módulo define sua própria interface.
export type Rec = Base & Record<string, any>;

class GCDB extends Dexie {
  constructor() {
    super('gc-life-os');
    const stores: Record<string, string> = {};
    for (const [name, extra] of Object.entries(COLLECTIONS)) {
      stores[name] = ['id', 'updatedAt', '_dirty', extra].filter(Boolean).join(', ');
    }
    this.version(1).stores(stores);
  }
}

export const db = new GCDB();
export const table = (c: Collection): Table<Rec, string> => db.table(c);

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2);

type Listener = () => void;
const writeListeners = new Set<Listener>();
export const onLocalWrite = (fn: Listener) => {
  writeListeners.add(fn);
  return () => writeListeners.delete(fn);
};
const notify = () => writeListeners.forEach((f) => f());

/** Cria ou substitui um registro. Retorna o registro salvo. */
export async function put<T extends Partial<Rec>>(c: Collection, data: T): Promise<Rec & T> {
  const now = Date.now();
  const prev = data.id ? await table(c).get(data.id) : undefined;
  const rec = {
    ...data,
    id: data.id || uid(),
    createdAt: prev?.createdAt ?? data.createdAt ?? now,
    updatedAt: Math.max(now, (prev?.updatedAt ?? 0) + 1),
    deleted: 0,
    _dirty: 1,
  } as Rec & T;
  await table(c).put(rec);
  notify();
  return rec;
}

export async function putMany(c: Collection, items: Partial<Rec>[]) {
  const now = Date.now();
  const recs = items.map((d, i) => ({ ...d, id: d.id || uid(), createdAt: d.createdAt ?? now, updatedAt: now + i, deleted: 0, _dirty: 1 })) as Rec[];
  await table(c).bulkPut(recs);
  notify();
  return recs;
}

/** Atualiza campos de um registro existente. */
export async function patch(c: Collection, id: string, changes: Partial<Rec>) {
  const prev = await table(c).get(id);
  if (!prev) return;
  const rec = { ...prev, ...changes, id, updatedAt: Math.max(Date.now(), prev.updatedAt + 1), _dirty: 1 } as Rec;
  await table(c).put(rec);
  notify();
  return rec;
}

/** Exclusão reversível: o registro vai para a lixeira (Perfil → Lixeira). */
export async function remove(c: Collection, id: string) {
  return patch(c, id, { deleted: 1, deletedAt: Date.now() });
}
export async function removeWhere(c: Collection, pred: (r: Rec) => boolean) {
  const items = (await table(c).toArray()).filter((r) => !r.deleted && pred(r));
  for (const r of items) await remove(c, r.id);
  return items.length;
}
export async function restore(c: Collection, id: string) {
  return patch(c, id, { deleted: 0, deletedAt: undefined });
}
/** Apaga de vez: mantém apenas a marca de exclusão para os outros aparelhos. */
export async function purge(c: Collection, id: string) {
  const prev = await table(c).get(id);
  if (!prev) return;
  await table(c).put({ id, createdAt: prev.createdAt, updatedAt: Date.now(), deleted: 1, purged: 1, _dirty: 1 } as Rec);
  notify();
}

export async function getOne<T = Rec>(c: Collection, id: string): Promise<(Rec & T) | undefined> {
  const r = await table(c).get(id);
  return r && !r.deleted ? (r as Rec & T) : undefined;
}
export async function all<T = Rec>(c: Collection): Promise<(Rec & T)[]> {
  return (await table(c).toArray()).filter((r) => !r.deleted) as (Rec & T)[];
}

// ---------- React hooks ----------
export function useAll<T = Rec>(c: Collection, sort?: (a: Rec & T, b: Rec & T) => number): (Rec & T)[] | undefined {
  return useLiveQuery(async () => {
    const items = (await table(c).toArray()).filter((r) => !r.deleted) as (Rec & T)[];
    return sort ? items.sort(sort) : items;
  }, [c]);
}
export function useOne<T = Rec>(c: Collection, id: string | undefined): (Rec & T) | undefined | null {
  return useLiveQuery(async () => {
    if (!id) return null;
    const r = await table(c).get(id);
    return r && !r.deleted ? (r as Rec & T) : null;
  }, [c, id]);
}
export function useQuery<T>(fn: () => Promise<T> | T, deps: unknown[] = []): T | undefined {
  return useLiveQuery(fn as () => Promise<T>, deps);
}

// Singleton docs (perfil e preferências)
export async function getDoc<T = Rec>(c: 'profile' | 'settings' | 'nutritionPlan', id = 'me'): Promise<(Rec & T) | undefined> {
  return getOne<T>(c, id);
}
export async function setDoc(c: 'profile' | 'settings' | 'nutritionPlan', changes: Partial<Rec>, id = 'me') {
  const prev = await table(c).get(id);
  return put(c, { ...(prev && !prev.deleted ? prev : {}), ...changes, id });
}
export function useDoc<T = Rec>(c: 'profile' | 'settings' | 'nutritionPlan', id = 'me') {
  return useOne<T>(c, id);
}
