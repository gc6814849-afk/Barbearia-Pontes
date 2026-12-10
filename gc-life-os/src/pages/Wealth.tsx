import { useEffect, useState } from 'react';
import { Plus, Home as HomeIcon, Bike, LineChart as LineIcon, Wallet, Package, Link2, Trash2, ExternalLink } from 'lucide-react';
import { put, useAll } from '../db/db';
import type { Asset, Account, CreditCard, Tx } from '../types';
import { daysBetween, fmtFull, fmtMonthShort, monthKey, today } from '../lib/dates';
import { money, money0, sum } from '../lib/format';
import { netWorth, assetValue } from '../calc/finance';
import { Bar, confirmRemove, Empty, Field, Item, Loading, MoneyInput, PageHead, Section, Sheet, Stat, toast, useEditor, Seg } from '../ui/ui';
import { LineSeries } from '../ui/charts';

const TYPE_ICON = { imovel: HomeIcon, veiculo: Bike, investimento: LineIcon, dinheiro: Wallet, outro: Package };
const TYPE_LABEL = { imovel: 'Imóvel', veiculo: 'Veículo', investimento: 'Investimento', dinheiro: 'Dinheiro guardado', outro: 'Outro bem' };
export const isStale = (a: Asset) => !a.lastConfirmed || daysBetween(a.lastConfirmed, today()) > 90;

export default function Wealth() {
  const assets = useAll<Asset>('assets');
  const accounts = useAll<Account>('accounts');
  const cards = useAll<CreditCard>('cards');
  const txs = useAll<Tx>('transactions');
  const snaps = useAll('netWorthSnapshots');
  const ed = useEditor<Asset>();
  const nw = assets && accounts && cards && txs ? netWorth({ assets, accounts, txs, cards }) : null;

  // Guarda uma foto do patrimônio por mês para o gráfico de evolução
  useEffect(() => {
    if (!nw || !snaps || (!assets?.length && !accounts?.length)) return;
    const m = monthKey();
    const cur = snaps.find((s) => s.month === m);
    if (!cur || Math.round(cur.net) !== Math.round(nw.net) || Math.round(cur.total) !== Math.round(nw.totalAssets)) put('netWorthSnapshots', { id: 'nw:' + m, month: m, total: nw.totalAssets, debts: nw.debts, net: nw.net });
  }, [nw?.net, nw?.totalAssets, snaps?.length]);

  if (!nw || !assets || !snaps || !txs) return <div className="page"><Loading /></div>;
  const stale = assets.filter(isStale);
  const unknownDebt = nw.assetsRows.filter((r) => r.unknownDebt);
  const history = [...snaps].sort((a, b) => a.month.localeCompare(b.month)).map((s) => ({ mes: fmtMonthShort(s.month), liquido: Math.round(s.net), total: Math.round(s.total) }));

  return (
    <div className="page">
      <PageHead title="Patrimônio" back actions={<button className="icon-btn accent" aria-label="Novo bem" onClick={ed.create}><Plus size={22} /></button>} />
      <div className="cols">
        <div className="card stack">
          <Stat k={unknownDebt.length ? 'Patrimônio líquido (incompleto)' : 'Patrimônio líquido'} n={<span className={nw.net < 0 ? 'neg' : ''}>{money(nw.net)}</span>} d={unknownDebt.length ? `Falta o saldo devedor de ${unknownDebt.map((r) => r.name).join(', ')}` : undefined} lg />
          <div className="kv">
            <span>Bens</span><span>{money(sum(nw.assetsRows.map((r) => r.value)))}</span>
            <span>Contas e dinheiro</span><span>{money(sum(nw.accountsRows.map((r) => Math.max(0, r.value))))}</span>
            <span className="total">Patrimônio total</span><span className="total">{money(nw.totalAssets)}</span>
            <span>Saldo devedor dos bens</span><span>{unknownDebt.length ? <span className="warn-ink">{sum(nw.assetsRows.map((r) => r.debt)) > 0 ? `− ${money(sum(nw.assetsRows.map((r) => r.debt)))} + ` : ''}não informado</span> : `− ${money(sum(nw.assetsRows.map((r) => r.debt)))}`}</span>
            <span>Cartões em aberto</span><span>− {money(nw.cardDebt)}</span>
            <span className="total">Dívidas</span><span className="total">− {money(nw.debts)}</span>
          </div>
          <p className="xs muted">Patrimônio total − Dívidas = Patrimônio líquido. Valores dos bens são os que você informou; atualize sempre que mudarem.</p>
        </div>
        <div className="stack">
          {stale.length > 0 && <div className="notice warn">{stale.length === 1 ? `Os valores de "${stale[0].name}" não são confirmados há mais de 90 dias.` : `${stale.length} bens estão com valores sem confirmação há mais de 90 dias.`} Abra o bem e toque em "Confirmar valores".</div>}
          {unknownDebt.length > 0 && <div className="notice warn"><span>Informe o saldo devedor de {unknownDebt.map((r) => r.name).join(', ')} (está no contrato ou no boleto). Até lá, o patrimônio líquido aparece maior do que o real.</span></div>}
          {history.length > 1 && <div className="card"><div className="strong small" style={{ marginBottom: 6 }}>Evolução mensal</div><LineSeries data={history} x="mes" series={[{ key: 'liquido', name: 'Líquido' }, { key: 'total', name: 'Total' }]} fmt={money0} height={170} /></div>}
        </div>
      </div>
      <Section title="Bens">
        {assets.length ? (
          <div className="group">
            {assets.map((a) => {
              const row = nw.assetsRows.find((r) => r.id === a.id)!;
              const Icon = TYPE_ICON[a.type] || Package;
              return <Item key={a.id} icon={<Icon size={16} />} title={a.name} sub={`${TYPE_LABEL[a.type]} · ${row.basis}${row.debt ? ` · deve ${money0(row.debt)}` : ''}${isStale(a) ? ' · confirmar valores' : ''}`} value={row.basis === 'sem valor' ? <span className="muted">sem valor</span> : money0(row.value)} onClick={() => ed.edit(a)} chevron />;
            })}
          </div>
        ) : <div className="card"><Empty title="Nenhum bem cadastrado" text="Imóveis, veículos, investimentos e dinheiro guardado." action={<button className="btn btn-primary btn-sm" onClick={ed.create}>Cadastrar bem</button>} /></div>}
      </Section>
      {nw.accountsRows.length > 0 && <Section title="Contas (do Financeiro)"><div className="group">{nw.accountsRows.map((r) => <Item key={r.id} title={r.name} value={money(r.value)} />)}</div></Section>}
      <AssetSheet open={ed.open} onClose={ed.close} asset={ed.rec} txs={txs} accounts={accounts || []} />
    </div>
  );
}

function AssetSheet({ open, onClose, asset, txs, accounts }: { open: boolean; onClose: () => void; asset: Asset | null; txs: Tx[]; accounts: Account[] }) {
  const [v, setV] = useState<Partial<Asset>>({});
  const [val, setVal] = useState<{ date: string; value: number | null }>({ date: today(), value: null });
  const [doc, setDoc] = useState({ name: '', url: '' });
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setV(asset ? { ...asset } : { type: 'imovel', valuation: [], documents: [] }); setErr(''); } }, [open, asset?.id]);
  const set = (k: keyof Asset, x: any) => setV((p) => ({ ...p, [k]: x }));
  const save = async (confirm = false) => {
    if (!v.name?.trim()) return setErr('Dê um nome ao bem.');
    await put('assets', { ...v, name: v.name.trim(), ...(confirm ? { lastConfirmed: today() } : {}) });
    toast(confirm ? 'Valores confirmados' : asset ? 'Bem atualizado' : 'Bem cadastrado');
    onClose();
  };
  const related = asset ? txs.filter((t) => t.assetId === asset.id && t.type === 'despesa') : [];
  const pctPaid = v.installmentsTotal ? (Number(v.installmentsPaid) || 0) / v.installmentsTotal : null;
  const valHistory = (v.valuation || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Sheet open={open} onClose={onClose} title={asset ? asset.name : 'Novo bem'} action={<button className="btn btn-primary btn-sm" onClick={() => save()}>Salvar</button>}>
      <div className="form">
        <Field label="Nome"><input className="input" value={v.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="Ex.: Apartamento, Lote, Moto" /></Field>
        <div className="field"><span>Tipo</span><Seg block value={v.type || 'imovel'} onChange={(x) => set('type', x)} options={[{ id: 'imovel', label: 'Imóvel' }, { id: 'veiculo', label: 'Veículo' }, { id: 'investimento', label: 'Invest.' }, { id: 'dinheiro', label: 'Dinheiro' }, { id: 'outro', label: 'Outro' }]} /></div>
        {(v.type === 'investimento' || v.type === 'dinheiro') && accounts.length > 0 && (
          <Field label="Usar saldo de uma conta (opcional)" hint="O valor passa a ser o saldo da conta no Financeiro."><select className="select" value={v.linkedAccountId || ''} onChange={(e) => set('linkedAccountId', e.target.value || undefined)}><option value="">Não, informar manualmente</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        )}
        <div className="form-row">
          <Field label="Valor de aquisição"><MoneyInput value={v.acquisitionValue} onChange={(x) => set('acquisitionValue', x)} /></Field>
          <Field label="Data da aquisição"><input className="input" type="date" value={v.acquisitionDate || ''} onChange={(e) => set('acquisitionDate', e.target.value)} /></Field>
        </div>
        {!v.linkedAccountId && <Field label="Valor estimado hoje" hint="Deixe vazio se não souber — o app usa o valor de aquisição e avisa."><MoneyInput value={v.estimatedValue} onChange={(x) => set('estimatedValue', x)} /></Field>}
        <div className="form-row">
          <Field label="Entrada"><MoneyInput value={v.downPayment} onChange={(x) => set('downPayment', x)} /></Field>
          <Field label="Valor da parcela"><MoneyInput value={v.installmentValue} onChange={(x) => set('installmentValue', x)} /></Field>
        </div>
        <div className="form-row">
          <Field label="Total de parcelas"><input className="input" type="number" value={v.installmentsTotal ?? ''} onChange={(e) => set('installmentsTotal', e.target.value === '' ? null : Number(e.target.value))} /></Field>
          <Field label="Parcelas pagas"><input className="input" type="number" value={v.installmentsPaid ?? ''} onChange={(e) => set('installmentsPaid', e.target.value === '' ? null : Number(e.target.value))} /></Field>
        </div>
        {pctPaid != null && <div><Bar value={pctPaid} /><div className="xs muted" style={{ marginTop: 4 }}>{Math.round(pctPaid * 100)}% das parcelas pagas</div></div>}
        <Field label="Saldo devedor atual" hint="Confira no extrato do financiamento ou contrato. Não é calculado para não usar dados desatualizados."><MoneyInput value={v.outstandingBalance} onChange={(x) => set('outstandingBalance', x)} /></Field>
        <Field label="Observações"><textarea className="textarea" value={v.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>

        <div className="field">
          <span>Histórico de valorização</span>
          {valHistory.length > 1 && <LineSeries data={valHistory.map((h) => ({ data: fmtFull(h.date), valor: h.value }))} x="data" series={[{ key: 'valor', name: 'Valor' }]} fmt={money0} height={150} />}
          {valHistory.map((h, i) => <div key={i} className="row-between small"><span>{fmtFull(h.date)}</span><span className="row"><span className="tnum">{money(h.value)}</span><button className="icon-btn" aria-label="Remover" onClick={() => set('valuation', (v.valuation || []).filter((x) => x !== h))}><Trash2 size={15} /></button></span></div>)}
          <div className="row"><input className="input" type="date" style={{ width: 150 }} value={val.date} onChange={(e) => setVal({ ...val, date: e.target.value })} /><div className="grow"><MoneyInput value={val.value} onChange={(x) => setVal({ ...val, value: x })} placeholder="Valor" /></div><button className="btn" onClick={() => { if (!val.value) return; set('valuation', [...(v.valuation || []), { date: val.date, value: val.value }]); set('estimatedValue', val.value); setVal({ date: today(), value: null }); }}>Registrar</button></div>
        </div>

        <div className="field">
          <span>Documentos (links)</span>
          {(v.documents || []).map((d, i) => <div key={i} className="row-between small"><a href={d.url} target="_blank" rel="noreferrer" className="row accent" style={{ gap: 4 }}><ExternalLink size={14} />{d.name}</a><button className="icon-btn" aria-label="Remover documento" onClick={() => set('documents', (v.documents || []).filter((_, j) => j !== i))}><Trash2 size={15} /></button></div>)}
          <div className="row"><input className="input" style={{ width: '40%' }} placeholder="Nome" value={doc.name} onChange={(e) => setDoc({ ...doc, name: e.target.value })} /><input className="input grow" placeholder="Link (Drive, iCloud…)" value={doc.url} onChange={(e) => setDoc({ ...doc, url: e.target.value })} /><button className="icon-btn solid" aria-label="Adicionar documento" onClick={() => { if (!doc.url) return; set('documents', [...(v.documents || []), { name: doc.name || 'Documento', url: doc.url }]); setDoc({ name: '', url: '' }); }}><Link2 size={16} /></button></div>
          <em className="hint" style={{ fontStyle: 'normal' }}>Guarde contratos e escrituras no Drive/iCloud e cole o link aqui — assim continuam privados.</em>
        </div>

        {asset && (
          <div className="field">
            <span>Despesas relacionadas ({money(sum(related.map((t) => t.amount)))})</span>
            {related.length ? <div className="group">{related.slice(0, 8).map((t) => <Item key={t.id} title={t.description} sub={fmtFull(t.date)} value={money(t.amount)} />)}</div> : <em className="hint" style={{ fontStyle: 'normal' }}>Ao lançar uma despesa, escolha este bem em "Relacionado a um bem".</em>}
          </div>
        )}
        {err && <div className="notice neg">{err}</div>}
        {asset && <div className="small muted">{asset.lastConfirmed ? `Valores confirmados em ${fmtFull(asset.lastConfirmed)}` : 'Valores nunca confirmados'} · base atual: {assetValue(asset).basis}</div>}
        <button className="btn btn-block" onClick={() => save(true)}>Confirmar valores (estão atualizados hoje)</button>
        {asset && <button className="btn btn-danger btn-block" onClick={async () => { if (await confirmRemove('assets', asset, 'este bem')) onClose(); }}>Excluir bem</button>}
      </div>
    </Sheet>
  );
}
