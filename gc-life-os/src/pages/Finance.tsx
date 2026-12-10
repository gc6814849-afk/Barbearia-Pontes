import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, CreditCard as CardIcon, Landmark, AlertTriangle, Download, Wallet, Repeat, CheckCircle2 } from 'lucide-react';
import { put, setDoc, useAll, useDoc } from '../db/db';
import type { Account, Bill, BillPayment, Budget, CreditCard, Settings, Tx } from '../types';
import { EXPENSE_CATEGORIES } from '../types';
import { addM, fmt, fmtMonth, fmtMonthShort, fmtShort, monthKey, monthsBack, today } from '../lib/dates';
import { money, money0, norm, pct, signed, sum } from '../lib/format';
import { accountBalance, billAppliesTo, billInstallmentNumber, billStatus, budgetFor, budgetUsage, cardUsage, detectRecurring, financeAlerts, forecast, invoice, monthSummary } from '../calc/finance';
export { financeAlerts };
import { AccountSheet, BillSheet, CardSheet, PayBillSheet, PayInvoiceSheet, TxSheet } from '../components/FinanceForms';
import { Bar, Chips, confirmRemove, Empty, Field, Item, Loading, MoneyInput, PageHead, Section, Seg, Sheet, Stat, toast, useEditor } from '../ui/ui';
import { BarSeries, LineSeries, RankBars } from '../ui/charts';
import { download, toCSV } from '../db/backup';

type Tab = 'resumo' | 'lancamentos' | 'contas' | 'orcamento' | 'vencimentos' | 'relatorios';

export function useFinance() {
  const txs = useAll<Tx>('transactions');
  const accounts = useAll<Account>('accounts');
  const cards = useAll<CreditCard>('cards');
  const bills = useAll<Bill>('bills');
  const payments = useAll<BillPayment>('billPayments');
  const budgets = useAll<Budget>('budgets');
  const settings = useDoc<Settings>('settings');
  if (!txs || !accounts || !cards || !bills || !payments || !budgets || settings === undefined) return null;
  return { txs, accounts, cards, bills, payments, budgets, settings: settings || undefined };
}

export default function Finance() {
  const f = useFinance();
  const [tab, setTab] = useState<Tab>('resumo');
  const [month, setMonth] = useState(monthKey());
  const txEd = useEditor<Tx>();
  const [txDefaults, setTxDefaults] = useState<Partial<Tx>>({});
  if (!f) return <div className="page"><Loading /></div>;
  const newTx = (d: Partial<Tx> = {}) => { setTxDefaults(d); txEd.create(); };

  return (
    <div className="page">
      <PageHead title="Financeiro" main actions={<button className="icon-btn accent" aria-label="Novo lançamento" onClick={() => newTx()}><Plus size={22} /></button>} />
      <div className="stack">
        <div className="seg" style={{ width: '100%' }} role="tablist">
          {([['resumo', 'Resumo'], ['lancamentos', 'Lançamentos'], ['contas', 'Contas'], ['orcamento', 'Orçamento'], ['vencimentos', 'Vencimentos'], ['relatorios', 'Relatórios']] as [Tab, string][]).map(([id, l]) => (
            <button key={id} role="tab" aria-pressed={tab === id} onClick={() => setTab(id)}>{l}</button>
          ))}
        </div>
        {tab !== 'contas' && tab !== 'relatorios' && (
          <div className="row-between">
            <button className="icon-btn solid" aria-label="Mês anterior" onClick={() => setMonth(addM(month + '-01', -1).slice(0, 7))}><ChevronLeft size={20} /></button>
            <span className="strong cap">{fmtMonth(month)}</span>
            <button className="icon-btn solid" aria-label="Próximo mês" onClick={() => setMonth(addM(month + '-01', 1).slice(0, 7))}><ChevronRight size={20} /></button>
          </div>
        )}
      </div>
      {tab === 'resumo' && <Summary f={f} month={month} onTx={txEd.edit} onNew={newTx} goTab={setTab} />}
      {tab === 'lancamentos' && <Transactions f={f} month={month} onTx={txEd.edit} />}
      {tab === 'contas' && <Accounts f={f} onNew={newTx} />}
      {tab === 'orcamento' && <Budgets f={f} month={month} />}
      {tab === 'vencimentos' && <Bills f={f} month={month} />}
      {tab === 'relatorios' && <Reports f={f} />}
      <TxSheet open={txEd.open} onClose={txEd.close} tx={txEd.rec} defaults={txDefaults} />
    </div>
  );
}

type F = NonNullable<ReturnType<typeof useFinance>>;

function Summary({ f, month, onTx, onNew, goTab }: { f: F; month: string; onTx: (t: Tx) => void; onNew: (d?: Partial<Tx>) => void; goTab: (t: Tab) => void }) {
  const s = monthSummary(month, { ...f, savingsGoal: f.settings?.monthlySavingsGoal });
  const prev = monthSummary(addM(month + '-01', -1).slice(0, 7), f);
  const usage = budgetUsage(f.budgets, s);
  const liquid = sum(f.accounts.filter((a) => !a.archived && a.type !== 'investimento').map((a) => accountBalance(a, f.txs)));
  const invested = sum(f.accounts.filter((a) => !a.archived && a.type === 'investimento').map((a) => accountBalance(a, f.txs)));
  const alerts = financeAlerts(f, month);
  const recent = f.txs.filter((t) => monthKey(t.date) === month && t.type !== 'pagamento_fatura').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 6);
  const budgetMap = budgetFor(f.budgets, month);

  if (!f.accounts.length && !f.txs.length) {
    return (
      <div className="card section">
        <Empty title="Comece pelo seu dinheiro de hoje" text="Cadastre suas contas (banco, poupança, dinheiro em espécie) com o saldo atual. Depois registre entradas e saídas — o resto é calculado." action={<button className="btn btn-primary" onClick={() => goTab('contas')}>Cadastrar contas</button>} />
      </div>
    );
  }
  return (
    <>
      <Section title="Para onde está indo meu dinheiro?">
        <div className="cols">
          <div className="card card-ink stack">
            <Stat k={<span className="muted">Quanto posso gastar sem prejudicar as metas</span>} n={<span style={{ color: s.canSpend < 0 ? 'var(--neg)' : undefined }}>{money(s.canSpend)}</span>} lg />
            <div className="kv" style={{ color: 'inherit' }}>
              <span className="muted">Recebi</span><span>{money(s.received)}</span>
              {s.expectedIncome > 0 && <><span className="muted">A receber</span><span>{money(s.expectedIncome)}</span></>}
              <span className="muted">Gastei</span><span>− {money(s.spent)}</span>
              <span className="muted">Investi / guardei</span><span>− {money(s.invested)}</span>
              <span className="muted">Comprometido até o fim do mês</span><span>− {money(s.committed)}</span>
              {s.savingsStillToDo > 0 && <><span className="muted">Falta guardar (meta do mês)</span><span>− {money(s.savingsStillToDo)}</span></>}
            </div>
            <p className="xs muted">Sobrou até agora: {money(s.left)}. Compras no cartão contam no mês da compra; o pagamento da fatura não é somado de novo.</p>
          </div>
          <div className="grid-2">
            <div className="card card-tight"><Stat k="Recebi" n={money0(s.received)} d={prev.received ? `${signed(s.received - prev.received)} vs mês anterior` : undefined} /></div>
            <div className="card card-tight"><Stat k="Gastei" n={money0(s.spent)} d={prev.spent ? `${signed(s.spent - prev.spent)} vs mês anterior` : undefined} /></div>
            <div className="card card-tight"><Stat k="Sobrou" n={<span className={s.left < 0 ? 'neg' : ''}>{money0(s.left)}</span>} /></div>
            <div className="card card-tight"><Stat k="Investi" n={money0(s.invested)} d={s.savingsGoal ? `meta ${money0(s.savingsGoal)}` : undefined} /></div>
            <div className="card card-tight"><Stat k="Saldo disponível" n={money0(liquid)} d="contas e dinheiro" /></div>
            <div className="card card-tight"><Stat k="Reservas e investimentos" n={money0(invested)} /></div>
          </div>
        </div>
      </Section>
      {alerts.length > 0 && (
        <Section title="Alertas">
          <div className="stack-sm">{alerts.map((a, i) => <div key={i} className={`notice ${a.level}`}><AlertTriangle size={16} style={{ flex: 'none', marginTop: 2 }} /><span>{a.text}</span></div>)}</div>
        </Section>
      )}
      <Section title="Onde estou gastando mais">
        <div className="card">
          {s.byCategory.length ? (
            <RankBars fmt={money0} rows={s.byCategory.slice(0, 8).map((c) => ({ label: c.category, value: c.amount, limit: budgetMap.get(c.category), sub: s.spent ? `${pct(c.amount / s.spent)} dos gastos` : undefined }))} />
          ) : <p className="small muted">Nenhuma despesa neste mês.</p>}
        </div>
      </Section>
      {s.committedItems.length > 0 && (
        <Section title="Comprometido" action={<button className="link" onClick={() => goTab('vencimentos')}>Vencimentos</button>}>
          <div className="group">{s.committedItems.sort((a, b) => (a.due || '').localeCompare(b.due || '')).map((c, i) => <Item key={i} title={c.label} sub={c.due ? `vence ${fmtShort(c.due)}` : undefined} value={money(c.amount)} />)}</div>
        </Section>
      )}
      {usage.length > 0 && (
        <Section title="Orçamento" action={<button className="link" onClick={() => goTab('orcamento')}>Editar</button>}>
          <div className="card stack">{usage.slice(0, 5).map((u) => <div key={u.category}><div className="row-between small"><span>{u.category}</span><span className="tnum">{money0(u.spent)} / {money0(u.limit)}</span></div><Bar value={u.ratio} tone={u.ratio > 1 ? 'neg' : u.ratio > 0.8 ? 'warn' : undefined} /></div>)}</div>
        </Section>
      )}
      <Section title="Últimos lançamentos" action={<button className="link" onClick={() => goTab('lancamentos')}>Ver todos</button>}>
        {recent.length ? <div className="group">{recent.map((t) => <TxRow key={t.id} t={t} f={f} onClick={() => onTx(t)} />)}</div> : <div className="card"><Empty title="Sem lançamentos neste mês" action={<button className="btn btn-sm" onClick={() => onNew()}>Novo lançamento</button>} /></div>}
      </Section>
    </>
  );
}


function TxRow({ t, f, onClick }: { t: Tx; f: F; onClick: () => void }) {
  const acc = f.accounts.find((a) => a.id === t.accountId)?.name;
  const card = f.cards.find((c) => c.id === t.cardId)?.name;
  const to = f.accounts.find((a) => a.id === t.toAccountId)?.name;
  const icon = t.type === 'receita' ? <ArrowDownLeft size={16} /> : t.type === 'despesa' ? <ArrowUpRight size={16} /> : t.type === 'transferencia' ? <ArrowLeftRight size={16} /> : <CardIcon size={16} />;
  const cls = t.type === 'receita' ? 'ico-pos' : t.type === 'despesa' ? '' : 'ico-accent';
  const value = t.type === 'receita' ? <span className="pos">+{money(t.amount)}</span> : t.type === 'despesa' ? <span>−{money(t.amount)}</span> : <span className="muted">{money(t.amount)}</span>;
  return (
    <Item icon={icon} iconClass={cls} title={<>{t.description}{t.installment && <span className="muted"> {t.installment.n}/{t.installment.total}</span>}</>}
      sub={[fmtShort(t.date), t.category, card ? `cartão ${card}` : t.type === 'transferencia' ? `${acc} → ${to}` : acc, t.paid === false ? 'agendado' : '', t.recurring ? 'recorrente' : ''].filter(Boolean).join(' · ')}
      value={value} onClick={onClick} />
  );
}

function Transactions({ f, month, onTx }: { f: F; month: string; onTx: (t: Tx) => void }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [cat, setCat] = useState('');
  const list = useMemo(() => f.txs.filter((t) => monthKey(t.date) === month && (!type || t.type === type) && (!cat || t.category === cat) && (!q || norm(t.description + ' ' + (t.notes || '')).includes(norm(q)))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [f.txs, month, q, type, cat]);
  const cats = [...new Set(f.txs.filter((t) => monthKey(t.date) === month && t.category).map((t) => t.category!))];
  const byDay = list.reduce<Record<string, Tx[]>>((acc, t) => ((acc[t.date] ||= []).push(t), acc), {});
  const exportCsv = () => download(`lancamentos-${month}.csv`, toCSV(list.map((t) => ({ ...t, conta: f.accounts.find((a) => a.id === t.accountId)?.name || '', cartao: f.cards.find((c) => c.id === t.cardId)?.name || '', valor: String(t.amount).replace('.', ','), parcela: t.installment ? `${t.installment.n}/${t.installment.total}` : '' })), [
    { key: 'date', label: 'Data' }, { key: 'type', label: 'Tipo' }, { key: 'description', label: 'Descrição' }, { key: 'category', label: 'Categoria' }, { key: 'valor', label: 'Valor' }, { key: 'conta', label: 'Conta' }, { key: 'cartao', label: 'Cartão' }, { key: 'parcela', label: 'Parcela' },
  ]), 'text/csv;charset=utf-8');
  return (
    <>
      <div className="stack section">
        <input className="input" placeholder="Buscar lançamento" value={q} onChange={(e) => setQ(e.target.value)} />
        <Chips value={type} onChange={(x: string) => setType(x === type ? '' : x)} options={[{ id: 'despesa', label: 'Despesas' }, { id: 'receita', label: 'Receitas' }, { id: 'transferencia', label: 'Transferências' }, { id: 'pagamento_fatura', label: 'Faturas' }]} />
        {cats.length > 1 && <Chips value={cat} onChange={(x: string) => setCat(x === cat ? '' : x)} options={cats.map((c) => ({ id: c, label: c }))} />}
      </div>
      {Object.keys(byDay).length ? Object.entries(byDay).map(([d, items]) => (
        <Section key={d} title={<span className="small muted cap">{fmt(d, "EEEE, d 'de' MMM")}</span>}>
          <div className="group">{items.map((t) => <TxRow key={t.id} t={t} f={f} onClick={() => onTx(t)} />)}</div>
        </Section>
      )) : <div className="card section"><Empty title="Nenhum lançamento encontrado" /></div>}
      {list.length > 0 && <button className="btn btn-block mt-lg" onClick={exportCsv}><Download size={16} />Exportar mês em CSV</button>}
    </>
  );
}

function Accounts({ f, onNew }: { f: F; onNew: (d?: Partial<Tx>) => void }) {
  const accEd = useEditor<Account>();
  const cardEd = useEditor<CreditCard>();
  const [payInv, setPayInv] = useState<{ card: CreditCard; month: string; open: number } | null>(null);
  const accounts = f.accounts.filter((a) => !a.archived);
  const total = sum(accounts.map((a) => accountBalance(a, f.txs)));
  return (
    <>
      <Section title="Contas e dinheiro" action={<button className="link" aria-label="Adicionar conta" onClick={accEd.create}>Adicionar</button>}>
        {accounts.length ? (
          <div className="group">
            {accounts.map((a) => <Item key={a.id} icon={a.type === 'especie' ? <Wallet size={16} /> : <Landmark size={16} />} title={a.name} sub={{ corrente: 'Conta corrente', poupanca: 'Poupança', especie: 'Dinheiro em espécie', investimento: 'Investimento / reserva', outro: 'Outro' }[a.type]} value={<span className={accountBalance(a, f.txs) < 0 ? 'neg' : ''}>{money(accountBalance(a, f.txs))}</span>} onClick={() => accEd.edit(a)} chevron />)}
            <Item title={<span className="strong">Total</span>} value={<span className="strong">{money(total)}</span>} />
          </div>
        ) : <div className="card"><Empty title="Nenhuma conta" text="Ex.: conta do banco, poupança, dinheiro na carteira." action={<button className="btn btn-primary btn-sm" onClick={accEd.create}>Adicionar conta</button>} /></div>}
        {accounts.length > 1 && <button className="btn btn-block mt" onClick={() => onNew({ type: 'transferencia' })}><ArrowLeftRight size={16} />Transferir entre contas</button>}
      </Section>
      <Section title="Cartões de crédito" action={<button className="link" aria-label="Adicionar cartão" onClick={cardEd.create}>Adicionar</button>}>
        {f.cards.filter((c) => !c.archived).length ? (
          <div className="stack">
            {f.cards.filter((c) => !c.archived).map((c) => {
              const u = cardUsage(c, f.txs);
              const openInv = u.invoices.filter((i) => i.open > 0);
              return (
                <div key={c.id} className="card stack-sm">
                  <button className="row-between" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }} onClick={() => cardEd.edit(c)}>
                    <span><span className="strong">{c.name}</span><span className="small muted" style={{ display: 'block' }}>Fecha dia {c.closingDay} · vence dia {c.dueDay}</span></span>
                    <CardIcon size={20} color="var(--muted)" />
                  </button>
                  {c.limit ? <><Bar value={u.used / c.limit} tone={u.used / c.limit > 0.8 ? 'warn' : undefined} /><div className="small muted">{money(u.used)} usados de {money(c.limit)} · disponível {money(u.available || 0)}</div></> : <div className="small muted">Em aberto: {money(u.used)}</div>}
                  {openInv.map((i) => (
                    <div key={i.month} className="row-between small">
                      <span>Fatura {i.month.split('-').reverse().join('/')} · vence {fmtShort(i.due)}</span>
                      <span className="row" style={{ gap: 8 }}><span className="tnum strong">{money(i.open)}</span><button className="btn btn-sm" onClick={() => setPayInv({ card: c, month: i.month, open: i.open })}>Pagar</button></span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : <div className="card"><p className="small muted">Cadastre seus cartões para acompanhar faturas, limite e parcelamentos.</p></div>}
      </Section>
      {f.accounts.some((a) => a.archived) && <Section title="Arquivadas"><div className="group">{f.accounts.filter((a) => a.archived).map((a) => <Item key={a.id} title={a.name} value={money(accountBalance(a, f.txs))} onClick={() => accEd.edit(a)} chevron />)}</div></Section>}
      <AccountSheet open={accEd.open} onClose={accEd.close} rec={accEd.rec} />
      <CardSheet open={cardEd.open} onClose={cardEd.close} rec={cardEd.rec} />
      <PayInvoiceSheet open={!!payInv} onClose={() => setPayInv(null)} card={payInv?.card || null} month={payInv?.month || ''} amountOpen={payInv?.open || 0} />
    </>
  );
}

function Budgets({ f, month }: { f: F; month: string }) {
  const s = monthSummary(month, f);
  const limits = budgetFor(f.budgets, month);
  const [edit, setEdit] = useState<{ category: string; limit: number | null; scope: 'mes' | 'padrao' } | null>(null);
  const [goal, setGoal] = useState<number | null>(f.settings?.monthlySavingsGoal ?? null);
  const cats = [...new Set([...limits.keys(), ...s.byCategory.map((c) => c.category)])];
  const saveLimit = async () => {
    if (!edit) return;
    const key = edit.scope === 'mes' ? month : 'padrao';
    const existing = f.budgets.find((b) => b.month === key && b.category === edit.category);
    if (!edit.limit) { if (existing) await confirmRemove('budgets', existing, 'este limite'); }
    else await put('budgets', { ...(existing || {}), month: key, category: edit.category, limit: edit.limit });
    setEdit(null);
  };
  const totalLimit = sum([...limits.values()]);
  return (
    <>
      <Section title="Meta de investimento mensal">
        <div className="card stack-sm">
          <p className="small muted">Quanto você quer guardar ou investir por mês. Entra no cálculo de "quanto posso gastar".</p>
          <div className="row"><div className="grow"><MoneyInput value={goal} onChange={setGoal} /></div><button className="btn" onClick={async () => { await setDoc('settings', { monthlySavingsGoal: goal || 0 }); toast('Meta salva'); }}>Salvar</button></div>
        </div>
      </Section>
      <Section title="Limites por categoria" action={<button className="link" onClick={() => setEdit({ category: EXPENSE_CATEGORIES[0], limit: null, scope: 'padrao' })}>Novo limite</button>}>
        {cats.length ? (
          <div className="card">
            <RankBars fmt={money0} rows={cats.map((c) => ({ label: c, value: s.byCategory.find((x) => x.category === c)?.amount || 0, limit: limits.get(c) }))} onClick={(i) => setEdit({ category: cats[i], limit: limits.get(cats[i]) ?? null, scope: f.budgets.some((b) => b.month === month && b.category === cats[i]) ? 'mes' : 'padrao' })} />
            {totalLimit > 0 && <div className="kv mt"><span>Total dos limites</span><span>{money(totalLimit)}</span><span>Gasto nas categorias com limite</span><span>{money(sum(cats.filter((c) => limits.has(c)).map((c) => s.byCategory.find((x) => x.category === c)?.amount || 0)))}</span></div>}
            <p className="xs muted mt">Toque numa categoria para definir ou alterar o limite. A linha vertical marca o limite.</p>
          </div>
        ) : <div className="card"><Empty title="Sem orçamento" text="Defina quanto pode gastar por categoria. Os limites padrão valem para todos os meses." action={<button className="btn btn-primary btn-sm" onClick={() => setEdit({ category: EXPENSE_CATEGORIES[0], limit: null, scope: 'padrao' })}>Criar limite</button>} /></div>}
      </Section>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title="Limite de gasto" action={<button className="btn btn-primary btn-sm" onClick={saveLimit}>Salvar</button>}>
        {edit && (
          <div className="form">
            <Field label="Categoria"><select className="select" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value, limit: limits.get(e.target.value) ?? null })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Limite mensal" hint="Deixe vazio para remover o limite."><MoneyInput value={edit.limit} onChange={(x) => setEdit({ ...edit, limit: x })} /></Field>
            <div className="field"><span>Vale para</span><Seg block value={edit.scope} onChange={(x) => setEdit({ ...edit, scope: x })} options={[{ id: 'padrao', label: 'Todos os meses' }, { id: 'mes', label: `Só ${fmtMonthShort(month)}` }]} /></div>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Bills({ f, month }: { f: F; month: string }) {
  const ed = useEditor<Bill>();
  const [pay, setPay] = useState<Bill | null>(null);
  const list = f.bills.filter((b) => billAppliesTo(b, month)).map((b) => ({ b, st: billStatus(b, month, f.payments, f.settings?.billAlertDays ?? 3) })).sort((a, b) => a.st.due.localeCompare(b.st.due));
  const inactive = f.bills.filter((b) => !billAppliesTo(b, month));
  const total = sum(list.map((x) => x.st.payment?.amount ?? x.b.amount));
  const paid = sum(list.filter((x) => x.st.status === 'paga').map((x) => x.st.payment!.amount));
  const tag = { paga: 'tag-pos', atrasada: 'tag-neg', 'vence-logo': 'tag-warn', pendente: '' } as const;
  const label = { paga: 'Paga', atrasada: 'Atrasada', 'vence-logo': 'Vence logo', pendente: 'Pendente' };
  return (
    <>
      <div className="grid-2 section">
        <div className="card card-tight"><Stat k="Contas do mês" n={money0(total)} d={`${list.length} contas`} /></div>
        <div className="card card-tight"><Stat k="Já pago" n={money0(paid)} d={`falta ${money0(total - paid)}`} /></div>
      </div>
      <Section title="Contas fixas e parcelas" action={<button className="link" aria-label="Adicionar conta fixa" onClick={ed.create}>Adicionar</button>}>
        {list.length ? (
          <div className="group">
            {list.map(({ b, st }) => (
              <div key={b.id} className="item" onClick={() => ed.edit(b)} role="button" tabIndex={0}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="t" style={{ display: 'block' }}>{b.name}{b.totalInstallments ? <span className="muted"> {billInstallmentNumber(b, month)}/{b.totalInstallments}</span> : null}</span>
                  <span className="s">{st.status === 'atrasada' || st.status === 'vence-logo' ? <span className={st.status === 'atrasada' ? 'neg' : 'warn'}>{label[st.status]} · </span> : null}vence {fmtShort(st.due)} · {b.category}{b.variable ? ' · valor variável' : ''}</span>
                </span>
                <span className="stack-sm" style={{ alignItems: 'flex-end', gap: 4 }}>
                  <span className="tnum strong">{money(st.payment?.amount ?? b.amount)}</span>
                  {st.status === 'paga' ? <span className={`tag ${tag[st.status]}`}><CheckCircle2 size={12} style={{ marginRight: 3 }} />{label[st.status]}</span> : <button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setPay(b); }}>Pagar</button>}
                </span>
              </div>
            ))}
          </div>
        ) : <div className="card"><Empty title="Nenhuma conta neste mês" text="Cadastre aluguel, parcelas do lote e do apartamento, internet, academia… e receba alerta antes do vencimento." action={<button className="btn btn-primary btn-sm" onClick={ed.create}>Adicionar conta</button>} /></div>}
      </Section>
      {inactive.length > 0 && <Section title="Fora deste mês"><div className="group">{inactive.map((b) => <Item key={b.id} title={b.name} sub={!b.active ? 'Inativa' : b.endMonth && month > b.endMonth ? 'Quitada' : `Começa em ${b.startMonth.split('-').reverse().join('/')}`} value={money(b.amount)} onClick={() => ed.edit(b)} chevron />)}</div></Section>}
      <BillSheet open={ed.open} onClose={ed.close} rec={ed.rec} />
      <PayBillSheet open={!!pay} onClose={() => setPay(null)} bill={pay} month={month} />
    </>
  );
}

function Reports({ f }: { f: F }) {
  const months = monthsBack(6);
  const rows = months.map((m) => { const s = monthSummary(m, f); return { mes: fmtMonthShort(m), receitas: Math.round(s.received), despesas: Math.round(s.spent), saldo: Math.round(s.left), investido: Math.round(s.invested) }; });
  const fc = forecast(6, f);
  const rec = detectRecurring(f.txs);
  const hasData = rows.some((r) => r.receitas || r.despesas);
  return (
    <>
      <Section title="Receitas e despesas — últimos 6 meses">
        <div className="card">{hasData ? <BarSeries data={rows} x="mes" series={[{ key: 'receitas', name: 'Receitas', color: 'var(--c2)' }, { key: 'despesas', name: 'Despesas', color: 'var(--c1)' }]} fmt={money0} /> : <p className="small muted">Sem lançamentos nos últimos meses.</p>}</div>
      </Section>
      {hasData && (
        <Section title="Comparativo">
          <div className="card scroll-x">
            <table className="table">
              <thead><tr><th>Mês</th><th className="r">Receitas</th><th className="r">Despesas</th><th className="r">Investido</th><th className="r">Sobrou</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.mes}><td>{r.mes}</td><td className="r">{money0(r.receitas)}</td><td className="r">{money0(r.despesas)}</td><td className="r">{money0(r.investido)}</td><td className={`r ${r.saldo < 0 ? 'neg' : ''}`}>{money0(r.saldo)}</td></tr>)}</tbody>
            </table>
          </div>
        </Section>
      )}
      <Section title="Previsão de saldo">
        <div className="card stack">
          <p className="small muted">Parte do saldo disponível hoje ({money(fc.start)}) e soma receitas recorrentes e agendadas, menos contas fixas, parcelas, faturas e despesas recorrentes ainda não pagas.</p>
          <LineSeries data={fc.rows.map((r) => ({ mes: fmtMonthShort(r.month), saldo: r.balance }))} x="mes" series={[{ key: 'saldo', name: 'Saldo previsto' }]} fmt={money0} refY={0} height={190} />
          <div className="scroll-x"><table className="table"><thead><tr><th>Mês</th><th className="r">Entra</th><th className="r">Sai</th><th className="r">Saldo</th></tr></thead><tbody>{fc.rows.map((r) => <tr key={r.month}><td>{fmtMonthShort(r.month)}</td><td className="r pos">{money0(r.income)}</td><td className="r">{money0(r.out)}</td><td className={`r strong ${r.balance < 0 ? 'neg' : ''}`}>{money0(r.balance)}</td></tr>)}</tbody></table></div>
        </div>
      </Section>
      <Section title="Gastos recorrentes identificados">
        {rec.length ? <div className="group">{rec.map((r) => <Item key={r.description} icon={<Repeat size={16} />} title={r.description} sub={`${r.category || ''} · aparece em ${r.months} ${r.months === 1 ? 'mês' : 'meses'}${r.flagged ? ' · marcado como recorrente' : ''}`} value={`~${money(r.avg)}`} />)}</div> : <div className="card"><p className="small muted">Quando uma despesa se repetir em 3 meses com valor parecido, ela aparece aqui.</p></div>}
      </Section>
    </>
  );
}
