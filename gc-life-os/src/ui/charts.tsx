import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import type { ReactNode } from 'react';

/**
 * Gráficos do app. Regras: um único eixo Y, marcas finas com pontas arredondadas,
 * grade discreta, legenda quando há 2+ séries, tooltip ao tocar/passar o mouse.
 * Cores categóricas fixas por entidade (--c1 … --c8), validadas para daltonismo.
 */
export const SERIES = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)', 'var(--c8)'];
const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;

function Tip({ active, payload, label, fmt, labelFmt }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px', fontSize: 13, boxShadow: '0 6px 18px rgba(0,0,0,.12)' }}>
      <div style={{ color: 'var(--muted)', marginBottom: 4 }}>{labelFmt ? labelFmt(label) : label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--ink)' }}>
          <i style={{ width: 8, height: 8, borderRadius: 2, background: p.color, display: 'inline-block' }} />
          <span style={{ color: 'var(--ink-2)' }}>{p.name}</span>
          <b style={{ marginLeft: 'auto', paddingLeft: 10, fontVariantNumeric: 'tabular-nums' }}>{fmt ? fmt(p.value) : p.value}</b>
        </div>
      ))}
    </div>
  );
}

export interface SeriesDef { key: string; name: string; color?: string }

export function Legend({ series }: { series: SeriesDef[] }) {
  if (series.length < 2) return null;
  return <div className="legend" style={{ marginBottom: 6 }}>{series.map((s, i) => <span key={s.key}><i style={{ background: s.color || SERIES[i] }} />{s.name}</span>)}</div>;
}

export function LineSeries({ data, x, series, fmt, labelFmt, height = 220, refY, refLabel, domain, title }: { data: any[]; x: string; series: SeriesDef[]; fmt?: (v: number) => string; labelFmt?: (v: any) => string; height?: number; refY?: number; refLabel?: string; domain?: [any, any]; title?: string }) {
  return (
    <figure style={{ margin: 0 }} aria-label={title}>
      <Legend series={series} />
      <div className="chart-box" style={{ height }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey={x} {...axis} tickFormatter={labelFmt} minTickGap={18} />
            <YAxis {...axis} width={48} tickFormatter={fmt ? (v) => compact(v, fmt) : undefined} domain={domain || ['auto', 'auto']} />
            <Tooltip content={<Tip fmt={fmt} labelFmt={labelFmt} />} cursor={{ stroke: 'var(--line-strong)', strokeWidth: 1 }} />
            {refY != null && <ReferenceLine y={refY} stroke="var(--muted)" strokeDasharray="4 4" label={refLabel ? { value: refLabel, fill: 'var(--muted)', fontSize: 11, position: 'insideTopRight' } : undefined} />}
            {series.map((s, i) => (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color || SERIES[i]} strokeWidth={2} dot={data.length < 20 ? { r: 3, strokeWidth: 2, fill: 'var(--surface)' } : false} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--surface)' }} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

export function BarSeries({ data, x, series, fmt, labelFmt, height = 220, stacked, refY, refLabel, title }: { data: any[]; x: string; series: SeriesDef[]; fmt?: (v: number) => string; labelFmt?: (v: any) => string; height?: number; stacked?: boolean; refY?: number; refLabel?: string; title?: string }) {
  return (
    <figure style={{ margin: 0 }} aria-label={title}>
      <Legend series={series} />
      <div className="chart-box" style={{ height }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis dataKey={x} {...axis} tickFormatter={labelFmt} minTickGap={8} />
            <YAxis {...axis} width={48} tickFormatter={fmt ? (v) => compact(v, fmt) : undefined} />
            <Tooltip content={<Tip fmt={fmt} labelFmt={labelFmt} />} cursor={{ fill: 'var(--surface-2)' }} />
            {refY != null && <ReferenceLine y={refY} stroke="var(--muted)" strokeDasharray="4 4" label={refLabel ? { value: refLabel, fill: 'var(--muted)', fontSize: 11, position: 'insideTopRight' } : undefined} />}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color || SERIES[i]} radius={stacked ? (i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]) : [4, 4, 0, 0]} stackId={stacked ? 's' : undefined} maxBarSize={28} stroke={stacked ? 'var(--surface)' : undefined} strokeWidth={stacked ? 2 : 0} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

/** Ranking horizontal em HTML (melhor que pizza para comparar categorias). Valores sempre visíveis. */
export function RankBars({ rows, fmt, max, color = 'var(--c1)', onClick }: { rows: { label: ReactNode; value: number; sub?: ReactNode; limit?: number }[]; fmt: (v: number) => string; max?: number; color?: string; onClick?: (i: number) => void }) {
  const m = max ?? Math.max(1, ...rows.map((r) => Math.max(r.value, r.limit || 0)));
  return (
    <div className="stack" style={{ gap: 10 }}>
      {rows.map((r, i) => (
        <div key={i} onClick={onClick ? () => onClick(i) : undefined} style={{ cursor: onClick ? 'pointer' : undefined }}>
          <div className="row-between small"><span className="ellipsis">{r.label}</span><span className="tnum strong">{fmt(r.value)}{r.limit ? <span className="muted"> / {fmt(r.limit)}</span> : null}</span></div>
          <div style={{ position: 'relative', height: 8, marginTop: 4, borderRadius: 4, background: 'var(--surface-2)' }}>
            <div style={{ position: 'absolute', inset: 0, width: `${Math.min(100, (r.value / m) * 100)}%`, background: r.limit && r.value > r.limit ? 'var(--neg)' : color, borderRadius: 4 }} />
            {r.limit ? <div style={{ position: 'absolute', top: -3, bottom: -3, left: `${Math.min(100, (r.limit / m) * 100)}%`, width: 2, background: 'var(--ink-2)', borderRadius: 1 }} title="Limite" /> : null}
          </div>
          {r.sub && <div className="xs muted" style={{ marginTop: 3 }}>{r.sub}</div>}
        </div>
      ))}
    </div>
  );
}

function compact(v: number, fmt: (v: number) => string) {
  if (Math.abs(v) >= 1000) {
    const s = fmt(v);
    if (s.includes('R$')) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  }
  return fmt(v);
}
