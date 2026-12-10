import { ALL_COLLECTIONS, LOCAL_ONLY, purge, restore, table, useQuery, type Collection, type Rec } from '../db/db';
import { confirmDialog, Empty, PageHead, toast } from '../ui/ui';
import { COLLECTION_INFO, recordTitle } from '../lib/records';

export default function Trash() {
  const items = useQuery(async () => {
    const out: { c: Collection; r: Rec }[] = [];
    for (const c of ALL_COLLECTIONS) {
      if (LOCAL_ONLY.includes(c)) continue;
      for (const r of await table(c).toArray()) if (r.deleted && !r.purged) out.push({ c, r });
    }
    return out.sort((a, b) => (b.r.deletedAt || 0) - (a.r.deletedAt || 0));
  }, []);
  return (
    <div className="page">
      <PageHead title="Lixeira" back sub="Itens excluídos ficam aqui até você apagá-los de vez." />
      {!items ? null : !items.length ? <div className="card"><Empty title="Lixeira vazia" /></div> : (
        <>
          <div className="group">
            {items.map(({ c, r }) => (
              <div key={c + r.id} className="item static">
                <span className="grow" style={{ minWidth: 0 }}><span className="t ellipsis" style={{ display: 'block' }}>{recordTitle(r)}</span><span className="s">{COLLECTION_INFO[c]?.label || c}{r.deletedAt ? ` · excluído em ${new Date(r.deletedAt).toLocaleDateString('pt-BR')}` : ''}</span></span>
                <button className="btn btn-sm" onClick={async () => { await restore(c, r.id); toast('Restaurado'); }}>Restaurar</button>
              </div>
            ))}
          </div>
          <button className="btn btn-danger btn-block mt-lg" onClick={async () => {
            if (!(await confirmDialog({ title: `Apagar ${items.length} itens para sempre?`, message: 'Isso não pode ser desfeito.', ok: 'Apagar de vez', danger: true }))) return;
            for (const { c, r } of items) await purge(c, r.id);
            toast('Lixeira esvaziada');
          }}>Esvaziar lixeira</button>
        </>
      )}
    </div>
  );
}
