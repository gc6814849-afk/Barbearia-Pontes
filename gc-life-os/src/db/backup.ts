import { ALL_COLLECTIONS, LOCAL_ONLY, table, type Rec, type Collection } from './db';
import { today } from '../lib/dates';

export interface Backup {
  app: 'GC LIFE OS';
  version: 1;
  exportedAt: string;
  collections: Partial<Record<Collection, Rec[]>>;
}

export async function exportAll(includeTrash = true): Promise<Backup> {
  const collections: Partial<Record<Collection, Rec[]>> = {};
  for (const c of ALL_COLLECTIONS) {
    if (LOCAL_ONLY.includes(c)) continue;
    const items = (await table(c).toArray()).filter((r) => includeTrash || !r.deleted).map(({ _dirty, ...r }) => r as Rec);
    if (items.length) collections[c] = items;
  }
  return { app: 'GC LIFE OS', version: 1, exportedAt: new Date().toISOString(), collections };
}

export function download(name: string, content: string | Blob, type = 'application/json') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function downloadBackup() {
  const b = await exportAll();
  download(`gc-life-os-backup-${today()}.json`, JSON.stringify(b, null, 1));
  localStorage.setItem('gc.lastBackup', String(Date.now()));
}

/** Importa um backup. 'merge' mantém a versão mais recente de cada registro. */
const SINGLETONS: Collection[] = ['profile', 'settings', 'nutritionPlan'];

export async function importBackup(json: unknown, mode: 'merge' | 'replace' = 'merge') {
  const b = json as Backup;
  if (!b || b.app !== 'GC LIFE OS' || !b.collections) throw new Error('Arquivo não é um backup do GC LIFE OS.');
  let added = 0, updated = 0;
  for (const [c, items] of Object.entries(b.collections) as [Collection, Rec[]][]) {
    if (!ALL_COLLECTIONS.includes(c) || !Array.isArray(items)) continue;
    const t = table(c);
    if (mode === 'replace') {
      const existing = await t.toArray();
      const now = Date.now();
      await t.bulkPut(existing.map((r) => ({ ...r, deleted: 1, deletedAt: now, updatedAt: now, _dirty: 1 }) as Rec));
    }
    for (const r of items) {
      if (!r?.id) continue;
      const cur = await t.get(r.id);
      const stamp = mode === 'replace' ? Date.now() : r.updatedAt || Date.now();
      if (!cur || mode === 'replace' || (r.updatedAt || 0) > cur.updatedAt) {
        await t.put({ ...r, updatedAt: stamp, _dirty: 1 } as Rec);
        cur ? updated++ : added++;
      } else if (SINGLETONS.includes(c)) {
        // Perfil e ajustes: o registro daqui é mais novo, mas campos vazios aqui são
        // preenchidos com os do arquivo (nada que você já preencheu é substituído).
        const empty = (x: unknown) => x == null || x === '';
        const fill = Object.fromEntries(Object.entries(r).filter(([k, x]) => !['id', 'createdAt', 'updatedAt', '_dirty', 'deleted', 'deletedAt'].includes(k) && !empty(x) && empty((cur as any)[k])));
        if (Object.keys(fill).length) {
          await t.put({ ...cur, ...fill, updatedAt: Date.now(), _dirty: 1 } as Rec);
          updated++;
        }
      }
    }
  }
  return { added, updated };
}

export function toCSV(rows: Record<string, unknown>[], columns: { key: string; label: string }[]) {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [columns.map((c) => esc(c.label)).join(';'), ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(';'))].join('\n');
}
