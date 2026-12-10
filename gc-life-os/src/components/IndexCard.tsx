import { useState } from 'react';
import { Info } from 'lucide-react';
import { evolutionIndex } from '../calc/evolution';
import type { LifeData } from '../lib/useLife';
import { Bar, Ring, Sheet } from '../ui/ui';
import { fmtShort } from '../lib/dates';

/** O anel do Índice de Evolução, com a composição sempre à vista. */
export function IndexCard({ d, compact }: { d: LifeData; compact?: boolean }) {
  const [info, setInfo] = useState(false);
  const r = evolutionIndex({ ...d, payments: d.payments, settings: d.settings });
  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div>
          <div className="strong">Índice de Evolução</div>
          <div className="xs muted">{fmtShort(r.start)} a {fmtShort(r.end)} · {r.used} de 6 áreas medidas</div>
        </div>
        <button className="icon-btn" aria-label="Como o índice é calculado" onClick={() => setInfo(true)}><Info size={19} /></button>
      </div>
      <div className="evo">
        <Ring value={r.score == null ? 0 : r.score / 100} size={compact ? 128 : 148} label={`Índice de Evolução: ${r.score ?? 'sem dados'}`}>
          <b>{r.score ?? '—'}</b>
          <span>{r.score == null ? 'sem dados' : 'de 100'}</span>
        </Ring>
        <div className="evo-parts">
          {r.parts.map((p) => (
            <div key={p.key} className={`evo-part ${p.value == null ? 'off' : ''}`} title={p.detail}>
              <span>{p.label}</span>
              <Bar value={p.value ?? 0} tone={p.value == null ? 'ink' : undefined} />
              <b>{p.value == null ? '—' : Math.round(p.value * 100)}</b>
            </div>
          ))}
        </div>
      </div>
      <Sheet open={info} onClose={() => setInfo(false)} title="Como o índice é calculado">
        <div className="stack">
          <p className="ink-2">O índice é a média das áreas que têm meta definida e registros nos últimos 7 dias. Áreas sem meta ou sem dados ficam fora da conta — nada é estimado. Relacionamento e vida espiritual não entram: não são competição.</p>
          <div className="group">
            {r.parts.map((p) => (
              <div key={p.key} className="item static">
                <span className="grow"><span className="t" style={{ display: 'block' }}>{p.label} {p.weight !== 1 && <span className="muted small">(peso {p.weight})</span>}</span><span className="s">{p.detail}{p.missing ? ` · ${p.missing}` : ''}</span></span>
                <span className="v">{p.value == null ? 'fora' : Math.round(p.value * 100)}</span>
              </div>
            ))}
          </div>
          <p className="small muted">Hábitos: check-ins feitos ÷ programados. Tarefas: concluídas ÷ com prazo no período. Estudos: minutos ÷ meta semanal. Treinos: dias treinados ÷ meta. Sono: horas dormidas ÷ meta, por noite registrada. Finanças: categorias dentro do limite ÷ categorias com limite no mês. Metas e pesos ficam em Perfil → Metas do índice.</p>
        </div>
      </Sheet>
    </div>
  );
}
