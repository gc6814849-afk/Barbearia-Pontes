import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ALL_COLLECTIONS, LOCAL_ONLY, table, useQuery, type Collection, type Rec } from '../db/db';
import { norm } from '../lib/format';
import { COLLECTION_INFO, TEXT_KEYS, recordTitle } from '../lib/records';
import { fmtFull } from '../lib/dates';
import { Empty, Item, PageHead } from '../ui/ui';

export { COLLECTION_INFO, recordTitle } from '../lib/records';

export default function SearchPage() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const index = useQuery(async () => {
    const out: { c: Collection; r: Rec; text: string }[] = [];
    for (const c of ALL_COLLECTIONS) {
      if (LOCAL_ONLY.includes(c) || !COLLECTION_INFO[c]) continue;
      for (const r of await table(c).toArray()) {
        if (r.deleted) continue;
        out.push({ c, r, text: norm(TEXT_KEYS.map((k) => (typeof r[k] === 'string' ? r[k] : '')).join(' ')) });
      }
    }
    return out;
  }, []);
  const results = useMemo(() => {
    const t = norm(q.trim());
    if (t.length < 2 || !index) return [];
    const words = t.split(/\s+/);
    return index.filter((x) => words.every((w) => x.text.includes(w))).slice(0, 80);
  }, [q, index]);
  return (
    <div className="page">
      <PageHead title="Buscar" back />
      <input className="input" autoFocus placeholder="Tarefas, gastos, anotações, diário…" value={q} onChange={(e) => setQ(e.target.value)} style={{ fontSize: 17 }} />
      <div className="section">
        {q.trim().length < 2 ? <p className="small muted">Digite ao menos 2 letras. A busca cobre todos os módulos.</p> : results.length ? (
          <div className="group">
            {results.map(({ c, r }) => <Item key={c + r.id} title={recordTitle(r)} sub={[COLLECTION_INFO[c]!.label, r.date ? fmtFull(r.date) : r.due ? fmtFull(r.due) : ''].filter(Boolean).join(' · ')} onClick={() => nav(COLLECTION_INFO[c]!.path)} chevron />)}
          </div>
        ) : <div className="card"><Empty title="Nada encontrado" text={`Nenhum registro com "${q}".`} /></div>}
      </div>
    </div>
  );
}
