import type { ProjectEntry } from '../types';
import { sum } from '../lib/format';

/** Caixa de um projeto: separado das finanças pessoais. Resultado = receitas − despesas − investimentos. */
export function projectMoney(entries: ProjectEntry[]) {
  const rec = sum(entries.filter((e) => e.type === 'receita').map((e) => Number(e.amount) || 0));
  const exp = sum(entries.filter((e) => e.type === 'despesa').map((e) => Number(e.amount) || 0));
  const inv = sum(entries.filter((e) => e.type === 'investimento').map((e) => Number(e.amount) || 0));
  return { rec, exp, inv, result: rec - exp - inv };
}
