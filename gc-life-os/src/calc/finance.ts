import type { Account, Asset, Bill, BillPayment, Budget, CreditCard, Tx } from '../types';
import { addM, daysBetween, monthKey, monthsAhead, today } from '../lib/dates';
import { money, money0, norm, pct, sum } from '../lib/format';
import { fmtShort } from '../lib/dates';

/** Mês de vencimento da fatura em que uma compra no cartão entra. */
export function invoiceMonthFor(card: Pick<CreditCard, 'closingDay' | 'dueDay'>, date: string): string {
  const day = Number(date.slice(8, 10));
  let closingMonth = date.slice(0, 7);
  if (day >= card.closingDay) closingMonth = addM(closingMonth + '-01', 1).slice(0, 7);
  return card.dueDay > card.closingDay ? closingMonth : addM(closingMonth + '-01', 1).slice(0, 7);
}
export const invoiceDueDate = (card: Pick<CreditCard, 'dueDay'>, month: string) => {
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  return `${month}-${String(Math.min(card.dueDay, last)).padStart(2, '0')}`;
};

const isExpense = (t: Tx) => t.type === 'despesa';
const isInvestment = (t: Tx, invAccounts: Set<string>) =>
  (t.type === 'despesa' && t.category === 'Investimentos') || (t.type === 'transferencia' && !!t.toAccountId && invAccounts.has(t.toAccountId));

/** Saldo de uma conta considerando apenas lançamentos efetivados (pagos/recebidos). */
export function accountBalance(acc: Account, txs: Tx[], upTo = '9999-12-31'): number {
  let b = Number(acc.initialBalance) || 0;
  for (const t of txs) {
    if (t.paid === false || t.date > upTo) continue;
    if (acc.initialDate && t.date < acc.initialDate) continue;
    const v = Number(t.amount) || 0;
    if (t.type === 'receita' && t.accountId === acc.id) b += v;
    else if (t.type === 'despesa' && t.accountId === acc.id && !t.cardId) b -= v;
    else if (t.type === 'transferencia') {
      if (t.accountId === acc.id) b -= v;
      if (t.toAccountId === acc.id) b += v;
    } else if (t.type === 'pagamento_fatura' && t.accountId === acc.id) b -= v;
  }
  return Math.round(b * 100) / 100;
}

export function invoice(card: CreditCard, txs: Tx[], month: string) {
  const items = txs.filter((t) => t.cardId === card.id && t.type === 'despesa' && t.invoiceMonth === month);
  const total = sum(items.map((t) => t.amount));
  const paid = sum(txs.filter((t) => t.cardId === card.id && t.type === 'pagamento_fatura' && t.invoiceMonth === month && t.paid !== false).map((t) => t.amount));
  const due = invoiceDueDate(card, month);
  return { month, items, total, paid, open: Math.max(0, Math.round((total - paid) * 100) / 100), due };
}
/** Limite comprometido = tudo que foi comprado e ainda não foi pago. */
export function cardUsage(card: CreditCard, txs: Tx[]) {
  const months = [...new Set(txs.filter((t) => t.cardId === card.id && t.invoiceMonth).map((t) => t.invoiceMonth!))].sort();
  const invoices = months.map((m) => invoice(card, txs, m));
  const used = sum(invoices.map((i) => i.open));
  return { invoices, used, available: card.limit ? card.limit - used : null };
}

export function billAppliesTo(b: Bill, month: string) {
  if (!b.active) return false;
  if (month < b.startMonth) return false;
  if (b.endMonth && month > b.endMonth) return false;
  return true;
}
export function billInstallmentNumber(b: Bill, month: string) {
  const [y1, m1] = b.startMonth.split('-').map(Number);
  const [y2, m2] = month.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) + 1;
}
export function billDueDate(b: Bill, month: string) {
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  return `${month}-${String(Math.min(b.dueDay, last)).padStart(2, '0')}`;
}
export type BillStatus = 'paga' | 'atrasada' | 'vence-logo' | 'pendente';
export function billStatus(b: Bill, month: string, payments: BillPayment[], alertDays = 3, ref = today()): { status: BillStatus; due: string; payment?: BillPayment; daysLeft: number } {
  const due = billDueDate(b, month);
  const payment = payments.find((p) => p.billId === b.id && p.month === month);
  const daysLeft = daysBetween(ref, due);
  if (payment) return { status: 'paga', due, payment, daysLeft };
  if (daysLeft < 0) return { status: 'atrasada', due, daysLeft };
  if (daysLeft <= alertDays) return { status: 'vence-logo', due, daysLeft };
  return { status: 'pendente', due, daysLeft };
}

export interface MonthSummary {
  month: string;
  received: number;
  expectedIncome: number;
  spent: number;
  invested: number;
  left: number;
  committed: number;
  committedItems: { label: string; amount: number; due?: string }[];
  savingsGoal: number;
  savingsStillToDo: number;
  canSpend: number;
  byCategory: { category: string; amount: number }[];
  cardSpent: number;
}

/**
 * "Para onde está indo meu dinheiro?" — tudo calculado a partir dos lançamentos.
 * Gasto = despesas pela data da compra (conta ou cartão), sem contar investimentos e
 * sem contar pagamento de fatura (que seria contagem dupla).
 */
export function monthSummary(month: string, d: { txs: Tx[]; accounts: Account[]; cards: CreditCard[]; bills: Bill[]; payments: BillPayment[]; savingsGoal?: number }, ref = today()): MonthSummary {
  const inv = new Set(d.accounts.filter((a) => a.type === 'investimento').map((a) => a.id));
  const inMonth = d.txs.filter((t) => monthKey(t.date) === month);
  const received = sum(inMonth.filter((t) => t.type === 'receita' && t.paid !== false).map((t) => t.amount));
  const expectedIncome = sum(inMonth.filter((t) => t.type === 'receita' && t.paid === false).map((t) => t.amount));
  const expenses = inMonth.filter((t) => isExpense(t) && !isInvestment(t, inv));
  const spentTx = expenses.filter((t) => t.paid !== false || t.cardId);
  const spent = sum(spentTx.map((t) => t.amount));
  const invested = sum(inMonth.filter((t) => isInvestment(t, inv) && t.paid !== false).map((t) => t.amount));
  const cardSpent = sum(spentTx.filter((t) => t.cardId).map((t) => t.amount));

  const committedItems: MonthSummary['committedItems'] = [];
  for (const b of d.bills) {
    if (!billAppliesTo(b, month)) continue;
    const st = billStatus(b, month, d.payments, 3, ref);
    if (st.status !== 'paga') committedItems.push({ label: b.name, amount: Number(b.amount) || 0, due: st.due });
  }
  for (const t of inMonth) {
    if (t.type === 'despesa' && t.paid === false && !t.cardId && !t.billId) committedItems.push({ label: t.description, amount: t.amount, due: t.date });
  }
  // Faturas de cartão com vencimento neste mês ainda em aberto
  for (const c of d.cards) {
    const i = invoice(c, d.txs, month);
    if (i.open > 0) committedItems.push({ label: `Fatura ${c.name}`, amount: i.open, due: i.due });
  }
  // Compras no cartão deste mês já estão em "gasto": abatemos para não contar duas vezes no "posso gastar"
  const committed = sum(committedItems.map((c) => c.amount));
  const cardAlreadyCounted = sum(d.cards.map((c) => sum(invoice(c, d.txs, month).items.filter((t) => monthKey(t.date) === month).map((t) => t.amount))));
  const savingsGoal = Number(d.savingsGoal) || 0;
  const savingsStillToDo = Math.max(0, savingsGoal - invested);
  const base = received + expectedIncome;
  const canSpend = Math.round((base - spent - invested - (committed - Math.min(committed, cardAlreadyCounted)) - savingsStillToDo) * 100) / 100;

  const cat: Record<string, number> = {};
  for (const t of expenses) if (t.paid !== false || t.cardId) cat[t.category || 'Outras despesas'] = (cat[t.category || 'Outras despesas'] || 0) + t.amount;
  const byCategory = Object.entries(cat).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);

  return { month, received, expectedIncome, spent, invested, left: received - spent - invested, committed, committedItems, savingsGoal, savingsStillToDo, canSpend, byCategory, cardSpent };
}

export function budgetFor(budgets: Budget[], month: string) {
  const specific = budgets.filter((b) => b.month === month);
  const defaults = budgets.filter((b) => b.month === 'padrao');
  const map = new Map<string, number>();
  for (const b of defaults) map.set(b.category, b.limit);
  for (const b of specific) map.set(b.category, b.limit);
  return map;
}
export function budgetUsage(budgets: Budget[], s: MonthSummary) {
  const limits = budgetFor(budgets, s.month);
  return [...limits.entries()].map(([category, limit]) => {
    const spent = s.byCategory.find((c) => c.category === category)?.amount || 0;
    return { category, limit, spent, ratio: limit > 0 ? spent / limit : 0 };
  }).sort((a, b) => b.ratio - a.ratio);
}

/** Despesas que se repetem em 3+ meses diferentes nos últimos 6 meses com valor parecido. */
export function detectRecurring(txs: Tx[], ref = monthKey()) {
  const from = addM(ref + '-01', -5).slice(0, 7);
  const groups: Record<string, Tx[]> = {};
  for (const t of txs) {
    if (t.type !== 'despesa' || monthKey(t.date) < from || t.installment) continue;
    const k = norm(t.description).replace(/\d+/g, '').trim();
    if (k) (groups[k] ||= []).push(t);
  }
  return Object.values(groups)
    .map((g) => {
      const months = new Set(g.map((t) => monthKey(t.date)));
      const amounts = g.map((t) => t.amount);
      const avg = sum(amounts) / amounts.length;
      const spread = avg ? (Math.max(...amounts) - Math.min(...amounts)) / avg : 0;
      return { description: g[g.length - 1].description, category: g[0].category, months: months.size, avg, flagged: g.some((t) => t.recurring), spread };
    })
    .filter((r) => r.flagged || (r.months >= 3 && r.spread < 0.25))
    .sort((a, b) => b.avg - a.avg);
}

/** Previsão de saldo: saldo líquido atual + receitas recorrentes − compromissos futuros. */
export function forecast(months: number, d: { txs: Tx[]; accounts: Account[]; cards: CreditCard[]; bills: Bill[]; payments: BillPayment[] }, ref = today()) {
  const liquid = d.accounts.filter((a) => !a.archived && a.type !== 'investimento');
  let balance = sum(liquid.map((a) => accountBalance(a, d.txs, ref)));
  const start = balance;
  // receitas recorrentes: último valor de cada descrição marcada como recorrente
  const lastRecurring = new Map<string, Tx>();
  for (const t of [...d.txs].sort((a, b) => a.date.localeCompare(b.date))) if (t.recurring && t.type !== 'transferencia') lastRecurring.set(norm(t.description) + t.type + (t.cardId ? 'c' : ''), t);
  const rows = monthsAhead(months, monthKey(ref)).map((m, idx) => {
    let income = 0, out = 0;
    const isCurrent = idx === 0;
    for (const t of lastRecurring.values()) {
      if (t.cardId || t.billId) continue;
      const already = d.txs.some((x) => monthKey(x.date) === m && norm(x.description) === norm(t.description) && x.type === t.type);
      if (already && isCurrent) continue;
      if (monthKey(t.date) >= m && !isCurrent) continue;
      if (t.type === 'receita') income += t.amount;
      else if (t.type === 'despesa') out += t.amount;
    }
    for (const t of d.txs) {
      if (monthKey(t.date) !== m || t.paid !== false) continue;
      if (t.type === 'receita') income += t.amount;
      else if (t.type === 'despesa' && !t.cardId && !t.billId) out += t.amount;
    }
    for (const b of d.bills) if (billAppliesTo(b, m) && !d.payments.some((p) => p.billId === b.id && p.month === m)) out += Number(b.amount) || 0;
    for (const c of d.cards) out += invoice(c, d.txs, m).open;
    balance += income - out;
    return { month: m, income, out, balance: Math.round(balance * 100) / 100 };
  });
  return { start, rows };
}

export function assetValue(a: Asset) {
  if (a.estimatedValue != null && a.estimatedValue !== ('' as any)) return { value: Number(a.estimatedValue), basis: 'estimado' as const };
  if (a.acquisitionValue != null && a.acquisitionValue !== ('' as any)) return { value: Number(a.acquisitionValue), basis: 'aquisição' as const };
  return { value: 0, basis: 'sem valor' as const };
}

/** Patrimônio total − Dívidas = Patrimônio líquido. */
export function netWorth(d: { assets: Asset[]; accounts: Account[]; txs: Tx[]; cards: CreditCard[] }, ref = today()) {
  const linked = new Set(d.assets.map((a) => a.linkedAccountId).filter(Boolean) as string[]);
  const assetsRows = d.assets.map((a) => {
    const v = a.linkedAccountId ? { value: accountBalance(d.accounts.find((x) => x.id === a.linkedAccountId)!, d.txs, ref) || 0, basis: 'saldo da conta' as const } : assetValue(a);
    return { id: a.id, name: a.name, type: a.type, ...v, debt: Number(a.outstandingBalance) || 0, unknownDebt: a.outstandingBalance == null && !!a.installmentValue };
  });
  const accountsRows = d.accounts.filter((a) => !a.archived && !linked.has(a.id)).map((a) => ({ id: a.id, name: a.name, value: accountBalance(a, d.txs, ref) }));
  const cardDebt = sum(d.cards.map((c) => cardUsage(c, d.txs).used));
  const totalAssets = sum(assetsRows.map((r) => r.value)) + sum(accountsRows.map((r) => Math.max(0, r.value)));
  const negativeAccounts = sum(accountsRows.map((r) => Math.min(0, r.value)));
  const debts = sum(assetsRows.map((r) => r.debt)) + cardDebt - negativeAccounts;
  return { assetsRows, accountsRows, cardDebt, totalAssets, debts, net: totalAssets - debts };
}

/** Gera as N parcelas de uma compra. No cartão, cada parcela cai numa fatura seguinte. */
export function buildInstallments(base: Omit<Tx, 'id' | 'createdAt' | 'updatedAt'>, total: number, card?: CreditCard, groupId = 'g' + Date.now().toString(36)): Partial<Tx>[] {
  const per = Math.round((base.amount / total) * 100) / 100;
  const last = Math.round((base.amount - per * (total - 1)) * 100) / 100;
  const firstInvoice = card ? invoiceMonthFor(card, base.date) : undefined;
  return Array.from({ length: total }, (_, i) => {
    const date = addM(base.date, i);
    return {
      ...base,
      amount: i === total - 1 ? last : per,
      date,
      description: base.description,
      installment: { n: i + 1, total },
      groupId,
      invoiceMonth: firstInvoice ? addM(firstInvoice + '-01', i).slice(0, 7) : undefined,
      paid: card ? true : date <= today(),
    };
  });
}

/** Alertas financeiros do mês: contas e faturas vencendo, limites estourados e saldo negativo. */
export function financeAlerts(f: { txs: Tx[]; accounts: Account[]; cards: CreditCard[]; bills: Bill[]; payments: BillPayment[]; budgets: Budget[]; settings?: { billAlertDays?: number } | null }, month = monthKey()) {
  const out: { level: 'warn' | 'neg'; text: string }[] = [];
  const alertDays = f.settings?.billAlertDays ?? 3;
  for (const b of f.bills) {
    if (!billAppliesTo(b, month)) continue;
    const st = billStatus(b, month, f.payments, alertDays);
    if (st.status === 'atrasada') out.push({ level: 'neg', text: `${b.name} (${money(b.amount)}) venceu em ${fmtShort(st.due)} e não foi paga.` });
    else if (st.status === 'vence-logo') out.push({ level: 'warn', text: `${b.name} (${money(b.amount)}) vence ${st.daysLeft === 0 ? 'hoje' : st.daysLeft === 1 ? 'amanhã' : `em ${st.daysLeft} dias`}.` });
  }
  for (const c of f.cards) {
    const i = invoice(c, f.txs, month);
    const dl = Math.round((new Date(i.due + 'T12:00').getTime() - new Date(today() + 'T12:00').getTime()) / 864e5);
    if (i.open > 0 && dl >= 0 && dl <= alertDays) out.push({ level: 'warn', text: `Fatura ${c.name} de ${money(i.open)} vence ${dl === 0 ? 'hoje' : `em ${dl} dias`}.` });
    if (i.open > 0 && dl < 0) out.push({ level: 'neg', text: `Fatura ${c.name} de ${money(i.open)} venceu em ${fmtShort(i.due)}.` });
  }
  const s = monthSummary(month, f as any);
  for (const u of budgetUsage(f.budgets, s)) {
    if (u.ratio > 1) out.push({ level: 'neg', text: `${u.category}: limite estourado (${money0(u.spent)} de ${money0(u.limit)}).` });
    else if (u.ratio >= 0.8) out.push({ level: 'warn', text: `${u.category}: ${pct(u.ratio)} do limite usado.` });
  }
  for (const a of f.accounts) if (!a.archived && accountBalance(a, f.txs) < 0) out.push({ level: 'neg', text: `${a.name} está com saldo negativo.` });
  return out;
}
