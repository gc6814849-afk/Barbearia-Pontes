import { useEffect, useState } from 'react';
import { all, put, putMany, remove, useAll } from '../db/db';
import type { Account, Asset, Bill, CreditCard, Tx, TxType } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../types';
import { addM, monthKey, today } from '../lib/dates';
import { money } from '../lib/format';
import { buildInstallments, invoiceMonthFor } from '../calc/finance';
import { confirmDialog, confirmRemove, Field, MoneyInput, RecordSheet, Seg, Sheet, Switch, toast, type FieldDef } from '../ui/ui';

export function TxSheet({ open, onClose, tx, defaults }: { open: boolean; onClose: () => void; tx?: Tx | null; defaults?: Partial<Tx> }) {
  const accounts = (useAll<Account>('accounts') || []).filter((a) => !a.archived);
  const cards = (useAll<CreditCard>('cards') || []).filter((a) => !a.archived);
  const assets = useAll<Asset>('assets') || [];
  const [v, setV] = useState<Partial<Tx>>({});
  const [method, setMethod] = useState<'conta' | 'cartao'>('conta');
  const [parcelas, setParcelas] = useState(1);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return;
    const base: Partial<Tx> = tx ? { ...tx } : { type: 'despesa', date: today(), paid: true, ...defaults };
    if (!tx && !base.accountId && accounts[0]) base.accountId = accounts[0].id;
    setV(base);
    setMethod(base.cardId ? 'cartao' : 'conta');
    setParcelas(1);
    setErr('');
  }, [open, tx?.id]);
  const set = (k: keyof Tx, x: any) => setV((p) => ({ ...p, [k]: x }));
  const type = (v.type || 'despesa') as TxType;
  const cats = type === 'receita' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const save = async () => {
    if (!v.amount || v.amount <= 0) return setErr('Informe um valor maior que zero.');
    if (type !== 'transferencia' && !v.description?.trim()) return setErr('Descreva o lançamento.');
    if (!v.date) return setErr('Informe a data.');
    if (type === 'transferencia' && (!v.accountId || !v.toAccountId || v.accountId === v.toAccountId)) return setErr('Escolha contas de origem e destino diferentes.');
    if (type !== 'transferencia' && method === 'conta' && !v.accountId) return setErr('Cadastre ou escolha uma conta.');
    if (method === 'cartao' && type === 'despesa' && !v.cardId) return setErr('Escolha o cartão.');
    const card = cards.find((c) => c.id === v.cardId);
    const rec: Partial<Tx> = { ...v, type, description: (v.description || (type === 'transferencia' ? 'Transferência' : '')).trim() };
    if (type !== 'despesa' || method === 'conta') { delete rec.cardId; delete rec.invoiceMonth; }
    if (type === 'despesa' && method === 'cartao' && card) { delete rec.accountId; rec.paid = true; rec.invoiceMonth = invoiceMonthFor(card, rec.date!); }
    if (type !== 'transferencia') delete rec.toAccountId;
    if (!rec.category && type !== 'transferencia') rec.category = type === 'receita' ? 'Outras receitas' : 'Outras despesas';
    if (!tx && type === 'despesa' && parcelas > 1) {
      const items = buildInstallments(rec as any, parcelas, method === 'cartao' ? card : undefined);
      await putMany('transactions', items);
      toast(`${parcelas} parcelas de ${money(items[0].amount)} lançadas`);
    } else {
      await put('transactions', rec);
      toast(tx ? 'Lançamento atualizado' : 'Lançamento salvo');
    }
    onClose();
  };
  const del = async () => {
    if (!tx) return;
    if (tx.groupId) {
      const ok = await confirmDialog({ title: 'Excluir parcelamento?', message: `Esta é a parcela ${tx.installment?.n}/${tx.installment?.total}. Excluir todas as parcelas deste parcelamento?`, ok: 'Excluir todas', danger: true });
      if (ok) {
        const group = (await all<Tx>('transactions')).filter((t) => t.groupId === tx.groupId);
        for (const g of group) await remove('transactions', g.id);
        toast(`${group.length} parcelas na lixeira`);
        return onClose();
      }
    }
    if (await confirmRemove('transactions', tx, 'este lançamento')) onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={tx ? 'Editar lançamento' : 'Novo lançamento'} action={<button className="btn btn-primary btn-sm" onClick={save}>Salvar</button>}>
      <div className="form">
        <Seg block value={type} onChange={(x) => { set('type', x); set('category', undefined); }} options={[{ id: 'despesa', label: 'Despesa' }, { id: 'receita', label: 'Receita' }, { id: 'transferencia', label: 'Transferência' }]} />
        <Field label="Valor"><MoneyInput value={v.amount} onChange={(x) => set('amount', x)} autoFocus={!tx} /></Field>
        {type !== 'transferencia' && <Field label="Descrição"><input className="input" value={v.description || ''} onChange={(e) => set('description', e.target.value)} placeholder={type === 'receita' ? 'Ex.: Salário' : 'Ex.: Mercado'} /></Field>}
        <div className="form-row">
          <Field label="Data"><input className="input" type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} /></Field>
          {type !== 'transferencia' && <Field label="Categoria"><select className="select" value={v.category || ''} onChange={(e) => set('category', e.target.value)}><option value="">Escolha</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>}
        </div>
        {type === 'despesa' && cards.length > 0 && (
          <div className="field"><span>Pagamento</span><Seg block value={method} onChange={setMethod} options={[{ id: 'conta', label: 'Conta / dinheiro' }, { id: 'cartao', label: 'Cartão de crédito' }]} /></div>
        )}
        {type === 'transferencia' ? (
          <div className="form-row">
            <Field label="De"><select className="select" value={v.accountId || ''} onChange={(e) => set('accountId', e.target.value)}><option value="">Escolha</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
            <Field label="Para"><select className="select" value={v.toAccountId || ''} onChange={(e) => set('toAccountId', e.target.value)}><option value="">Escolha</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          </div>
        ) : method === 'cartao' && type === 'despesa' ? (
          <Field label="Cartão" hint={v.cardId && v.date ? `Entra na fatura com vencimento em ${(() => { const c = cards.find((x) => x.id === v.cardId); return c ? invoiceMonthFor(c, v.date).split('-').reverse().join('/') : ''; })()}` : undefined}>
            <select className="select" value={v.cardId || ''} onChange={(e) => set('cardId', e.target.value)}><option value="">Escolha</option>{cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </Field>
        ) : (
          <Field label={type === 'receita' ? 'Recebido em' : 'Pago com'} hint={!accounts.length ? 'Cadastre uma conta em Financeiro → Contas (ex.: Nubank, Dinheiro).' : undefined}>
            <select className="select" value={v.accountId || ''} onChange={(e) => set('accountId', e.target.value)}><option value="">Escolha</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </Field>
        )}
        {!tx && type === 'despesa' && (
          <Field label="Parcelas" hint={parcelas > 1 && v.amount ? `${parcelas}× de ${money(v.amount / parcelas)} — valor informado é o total da compra` : 'Deixe 1 para pagamento à vista'}>
            <input className="input" type="number" min={1} max={72} value={parcelas} onChange={(e) => setParcelas(Math.max(1, Math.min(72, Number(e.target.value) || 1)))} />
          </Field>
        )}
        {tx?.installment && <div className="notice small">Parcela {tx.installment.n} de {tx.installment.total}. Alterações valem só para esta parcela.</div>}
        {type !== 'transferencia' && method === 'conta' && (
          <div className="row-between"><span className="field"><span>{type === 'receita' ? 'Já recebido' : 'Já pago'}</span><em className="hint" style={{ fontStyle: 'normal' }}>Desligue para lançamentos agendados (entram em "comprometido").</em></span><Switch checked={v.paid !== false} onChange={(x) => set('paid', x)} label="Efetivado" /></div>
        )}
        {type !== 'transferencia' && (
          <div className="row-between"><span className="field"><span>Recorrente todo mês</span><em className="hint" style={{ fontStyle: 'normal' }}>Usado na previsão de saldo.</em></span><Switch checked={!!v.recurring} onChange={(x) => set('recurring', x)} label="Recorrente" /></div>
        )}
        {type === 'despesa' && assets.length > 0 && (
          <Field label="Relacionado a um bem (opcional)"><select className="select" value={v.assetId || ''} onChange={(e) => set('assetId', e.target.value || undefined)}><option value="">Nenhum</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        )}
        <Field label="Observações"><textarea className="textarea" style={{ minHeight: 64 }} value={v.notes || ''} onChange={(e) => set('notes', e.target.value)} /></Field>
        {err && <div className="notice neg">{err}</div>}
        {tx && <button className="btn btn-danger btn-block" onClick={del}>Excluir lançamento</button>}
      </div>
    </Sheet>
  );
}

export const accountFields: FieldDef[] = [
  { key: 'name', label: 'Nome', type: 'text', required: true, placeholder: 'Ex.: Nubank, Caixa, Dinheiro na carteira' },
  { key: 'type', label: 'Tipo', type: 'select', required: true, options: [{ id: 'corrente', label: 'Conta corrente' }, { id: 'poupanca', label: 'Poupança' }, { id: 'especie', label: 'Dinheiro em espécie' }, { id: 'investimento', label: 'Investimento / reserva' }, { id: 'outro', label: 'Outro' }] },
  { key: 'initialBalance', label: 'Saldo na data inicial', type: 'money', hint: 'Confira no app do banco. Lançamentos anteriores a essa data não entram no saldo.' },
  { key: 'initialDate', label: 'Data do saldo inicial', type: 'date' },
  { key: 'archived', label: 'Arquivar conta', type: 'switch' },
];
export function AccountSheet({ open, onClose, rec }: { open: boolean; onClose: () => void; rec: Account | null }) {
  return <RecordSheet open={open} onClose={onClose} collection="accounts" title={rec ? 'Editar conta' : 'Nova conta'} fields={accountFields} initial={rec} defaults={{ type: 'corrente', initialBalance: 0, initialDate: today() }} what="esta conta" />;
}
export const cardFields: FieldDef[] = [
  { key: 'name', label: 'Nome do cartão', type: 'text', required: true },
  { key: 'limit', label: 'Limite', type: 'money' },
  { key: 'closingDay', label: 'Dia do fechamento', type: 'number', required: true, hint: 'Compras a partir deste dia entram na fatura seguinte.' },
  { key: 'dueDay', label: 'Dia do vencimento', type: 'number', required: true },
  { key: 'archived', label: 'Arquivar cartão', type: 'switch' },
];
export function CardSheet({ open, onClose, rec }: { open: boolean; onClose: () => void; rec: CreditCard | null }) {
  return <RecordSheet open={open} onClose={onClose} collection="cards" title={rec ? 'Editar cartão' : 'Novo cartão'} fields={cardFields} initial={rec} what="este cartão" />;
}

export function BillSheet({ open, onClose, rec }: { open: boolean; onClose: () => void; rec: Bill | null }) {
  const accounts = useAll<Account>('accounts') || [];
  const assets = useAll<Asset>('assets') || [];
  const fields: FieldDef[] = [
    { key: 'name', label: 'Conta', type: 'text', required: true, placeholder: 'Ex.: Parcela do lote, Internet, Energia' },
    { key: 'amount', label: 'Valor', type: 'money', required: true, hint: 'Para contas variáveis, use o valor médio e ajuste ao pagar.' },
    { key: 'dueDay', label: 'Dia do vencimento', type: 'number', required: true },
    { key: 'category', label: 'Categoria', type: 'select', required: true, options: EXPENSE_CATEGORIES.map((c) => ({ id: c, label: c })) },
    { key: 'startMonth', label: 'Primeiro mês', type: 'month', required: true },
    { key: 'totalInstallments', label: 'Total de parcelas (vazio = sem fim)', type: 'number' },
    { key: 'accountId', label: 'Pagar normalmente com', type: 'select', options: accounts.map((a) => ({ id: a.id, label: a.name })) },
    { key: 'assetId', label: 'Bem relacionado', type: 'select', options: assets.map((a) => ({ id: a.id, label: a.name })) },
    { key: 'variable', label: 'Valor varia todo mês', type: 'switch' },
    { key: 'active', label: 'Ativa', type: 'switch' },
    { key: 'notes', label: 'Observações', type: 'textarea' },
  ];
  return (
    <RecordSheet open={open} onClose={onClose} collection="bills" title={rec ? 'Editar conta fixa' : 'Nova conta fixa ou parcela'} fields={fields} initial={rec}
      defaults={{ active: true, startMonth: monthKey(), category: 'Contas' }} what="esta conta fixa"
      onSaved={(r) => { const endMonth = r.totalInstallments ? addM(r.startMonth + '-01', Number(r.totalInstallments) - 1).slice(0, 7) : undefined; if (endMonth !== r.endMonth) put('bills', { ...r, endMonth }); }} />
  );
}

/** Registra o pagamento de uma conta fixa: cria a despesa e marca o mês como pago. */
export function PayBillSheet({ open, onClose, bill, month }: { open: boolean; onClose: () => void; bill: Bill | null; month: string }) {
  const accounts = (useAll<Account>('accounts') || []).filter((a) => !a.archived);
  const [amount, setAmount] = useState<number | null>(null);
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(today());
  useEffect(() => { if (open && bill) { setAmount(bill.amount); setAccountId(bill.accountId || accounts[0]?.id || ''); setDate(today()); } }, [open, bill?.id]);
  if (!bill) return null;
  const pay = async () => {
    if (!amount || !accountId) return toast('Informe valor e conta');
    const n = bill.totalInstallments ? ` (${Math.min(bill.totalInstallments, (Number(month.slice(0, 4)) - Number(bill.startMonth.slice(0, 4))) * 12 + Number(month.slice(5)) - Number(bill.startMonth.slice(5)) + 1)}/${bill.totalInstallments})` : '';
    const tx = await put('transactions', { type: 'despesa', amount, date, description: bill.name + n, category: bill.category, accountId, paid: true, billId: bill.id, assetId: bill.assetId });
    await put('billPayments', { id: `${bill.id}:${month}`, billId: bill.id, month, txId: tx.id, amount, paidOn: date });
    toast(`${bill.name} paga`);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Pagar ${bill.name}`} action={<button className="btn btn-primary btn-sm" onClick={pay}>Confirmar</button>}>
      <div className="form">
        <Field label="Valor pago"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="Data do pagamento"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Conta usada"><select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}><option value="">Escolha</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <p className="small muted">Vai gerar uma despesa de {money(amount)} em {bill.category} e marcar {month.split('-').reverse().join('/')} como pago.</p>
      </div>
    </Sheet>
  );
}

export function PayInvoiceSheet({ open, onClose, card, month, amountOpen }: { open: boolean; onClose: () => void; card: CreditCard | null; month: string; amountOpen: number }) {
  const accounts = (useAll<Account>('accounts') || []).filter((a) => !a.archived && a.type !== 'investimento');
  const [amount, setAmount] = useState<number | null>(amountOpen);
  const [accountId, setAccountId] = useState('');
  useEffect(() => { if (open) { setAmount(amountOpen); setAccountId(card?.payFromAccountId || accounts[0]?.id || ''); } }, [open, card?.id, month]);
  if (!card) return null;
  const pay = async () => {
    if (!amount || !accountId) return toast('Informe valor e conta');
    await put('transactions', { type: 'pagamento_fatura', amount, date: today(), description: `Fatura ${card.name}`, cardId: card.id, invoiceMonth: month, accountId, paid: true });
    toast('Pagamento da fatura registrado');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Pagar fatura ${card.name}`} action={<button className="btn btn-primary btn-sm" onClick={pay}>Confirmar</button>}>
      <div className="form">
        <Field label="Valor"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <Field label="Pagar com"><select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}><option value="">Escolha</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <p className="small muted">O pagamento sai da conta escolhida. As compras já contaram como gasto no mês em que foram feitas, então o pagamento não é somado de novo.</p>
      </div>
    </Sheet>
  );
}
