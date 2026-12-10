import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { billStatus, invoice, invoiceMonthFor, monthSummary, netWorth } from './finance';
import { bmr, calcTargets, validateInput } from './nutrition';
import { logIndex, rate, streak } from './habits';
import { evolutionIndex } from './evolution';
import { newSrs, review } from './srs';
import { e1rm, newRecords, pace, personalRecords, planForDay } from './workout';
import { projectMoney } from './projectMoney';
import { periodReport } from './report';
import { coupleDates } from '../lib/couple';
import { dayStreak, nextMonthly } from '../lib/dates';
import { localAnswer } from '../lib/assistantLocal';
import type { LifeData } from '../lib/useLife';
import type { AData } from '../lib/assistantData';

const OLD = new Date('2020-01-01T12:00:00').getTime();
const rec = <T extends object>(x: T, i = 0) => ({ id: 'id' + i + Math.random().toString(36).slice(2, 7), createdAt: OLD, updatedAt: OLD, deleted: 0, ...x }) as any;

const empty = (): AData => ({
  tasks: [], events: [], routine: [], goals: [], habits: [], habitLogs: [], accounts: [], cards: [], txs: [], bills: [], payments: [], budgets: [], assets: [],
  studySessions: [], subjects: [], studyTracks: [], simulados: [], flashcards: [], workoutSessions: [], workoutPlans: [], cardio: [], sleep: [], weights: [], meals: [], water: [],
  journal: [], projects: [], projectEntries: [], spiritual: [], bibleReads: [], couple: [], studyItems: [],
});

describe('finanças', () => {
  const card = { closingDay: 25, dueDay: 5 };
  it('compra antes do fechamento entra na fatura que vence no mês seguinte', () => {
    expect(invoiceMonthFor(card, '2026-03-10')).toBe('2026-04');
  });
  it('compra no dia do fechamento ou depois vai para a fatura seguinte', () => {
    expect(invoiceMonthFor(card, '2026-03-25')).toBe('2026-05');
  });
  it('vencimento depois do fechamento no mesmo mês', () => {
    expect(invoiceMonthFor({ closingDay: 3, dueDay: 10 }, '2026-03-01')).toBe('2026-03');
  });

  it('calcula quanto ainda pode gastar sem contar duas vezes', () => {
    const acc = rec({ name: 'Conta', type: 'corrente', initialBalance: 0 });
    const cc = rec({ name: 'Cartão', closingDay: 25, dueDay: 5, limit: 2000 });
    const bill = rec({ name: 'Parcela do imóvel', amount: 650, dueDay: 20, category: 'Moradia', startMonth: '2026-01', active: true });
    const txs = [
      rec({ type: 'receita', amount: 3000, date: '2026-03-05', description: 'Salário', accountId: acc.id }),
      rec({ type: 'despesa', amount: 200, date: '2026-03-06', description: 'Mercado', category: 'Alimentação', accountId: acc.id }),
      rec({ type: 'despesa', amount: 100, date: '2026-03-07', description: 'Gasolina', category: 'Transporte', cardId: cc.id, invoiceMonth: '2026-04' }),
      rec({ type: 'despesa', amount: 300, date: '2026-03-08', description: 'Tesouro', category: 'Investimentos', accountId: acc.id }),
    ];
    const s = monthSummary('2026-03', { txs, accounts: [acc], cards: [cc], bills: [bill], payments: [], savingsGoal: 500 }, '2026-03-10');
    expect(s.received).toBe(3000);
    expect(s.spent).toBe(300); // 200 conta + 100 cartão; investimento fica de fora
    expect(s.invested).toBe(300);
    expect(s.committed).toBe(650);
    expect(s.savingsStillToDo).toBe(200);
    // 3000 − 300 gasto − 300 investido − 650 a pagar − 200 a guardar
    expect(s.canSpend).toBe(1550);
    expect(s.byCategory.map((c) => c.category)).toEqual(['Alimentação', 'Transporte']);
  });

  it('status da conta fixa: paga, vence logo e atrasada', () => {
    const b = rec({ name: 'Luz', amount: 150, dueDay: 12, category: 'Casa', startMonth: '2026-01', active: true });
    expect(billStatus(b, '2026-03', [], 3, '2026-03-10').status).toBe('vence-logo');
    expect(billStatus(b, '2026-03', [], 3, '2026-03-01').status).toBe('pendente');
    expect(billStatus(b, '2026-03', [], 3, '2026-03-13').status).toBe('atrasada');
    expect(billStatus(b, '2026-03', [rec({ billId: b.id, month: '2026-03', amount: 150, date: '2026-03-11' })], 3, '2026-03-13').status).toBe('paga');
  });

  it('fatura desconta pagamentos', () => {
    const cc = rec({ name: 'C', closingDay: 25, dueDay: 5 });
    const txs = [rec({ type: 'despesa', amount: 400, date: '2026-03-01', description: 'x', cardId: cc.id, invoiceMonth: '2026-04' }), rec({ type: 'pagamento_fatura', amount: 150, date: '2026-04-02', description: 'p', cardId: cc.id, invoiceMonth: '2026-04' })];
    const i = invoice(cc, txs, '2026-04');
    expect(i.total).toBe(400);
    expect(i.open).toBe(250);
    expect(i.due).toBe('2026-04-05');
  });

  it('patrimônio líquido não inventa saldo devedor desconhecido', () => {
    const lot = rec({ name: 'Terreno', type: 'imovel', acquisitionValue: 60000, installmentValue: 650, outstandingBalance: null });
    const nw = netWorth({ assets: [lot], accounts: [], txs: [], cards: [] });
    expect(nw.totalAssets).toBe(60000);
    expect(nw.debts).toBe(0);
    expect(nw.assetsRows[0].unknownDebt).toBe(true);
  });

  it('caixa de projeto é independente', () => {
    const m = projectMoney([rec({ type: 'receita', amount: 500 }), rec({ type: 'despesa', amount: 120 }), rec({ type: 'investimento', amount: 200 })] as any);
    expect(m).toEqual({ rec: 500, exp: 120, inv: 200, result: 180 });
  });
});

describe('nutrição', () => {
  it('Mifflin-St Jeor', () => {
    expect(bmr({ sex: 'M', age: 19, weightKg: 72, heightCm: 174 })).toBe(1717.5);
    expect(bmr({ sex: 'F', age: 30, weightKg: 60, heightCm: 165 })).toBeCloseTo(1320.25);
  });
  it('exige todos os dados antes de calcular', () => {
    expect(validateInput({})).toEqual(['sexo', 'idade', 'peso', 'altura', 'nível de atividade', 'objetivo']);
    expect(validateInput({ sex: 'M', age: 19, weightKg: 72, heightCm: 174, activity: 'moderado', goal: 'ganhar' })).toEqual([]);
  });
  it('metas fecham com as calorias', () => {
    const t = calcTargets({ sex: 'M', age: 19, weightKg: 72, heightCm: 174, activity: 'moderado', goal: 'ganhar' });
    expect(t.protein).toBe(144);
    const fromMacros = t.protein * 4 + t.carbs * 4 + t.fat * 9;
    expect(Math.abs(fromMacros - t.kcal)).toBeLessThanOrEqual(4);
  });
});

describe('hábitos', () => {
  const h = rec({ name: 'Ler', days: [], target: 1 });
  const logs = ['2026-03-08', '2026-03-09', '2026-03-10'].map((date) => rec({ habitId: h.id, date, count: 1 }));
  const idx = logIndex(logs);
  it('sequência atual conta dias seguidos', () => {
    expect(streak(h, idx, '2026-03-10')).toBe(3);
  });
  it('hoje em aberto não quebra a sequência', () => {
    expect(streak(h, idx, '2026-03-11')).toBe(3);
  });
  it('taxa de cumprimento', () => {
    expect(rate([h], idx, ['2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10']).ratio).toBe(0.75);
  });
  it('dias seguidos genérico', () => {
    expect(dayStreak(['2026-03-09', '2026-03-10'], '2026-03-10')).toBe(2);
  });
});

describe('índice de evolução', () => {
  it('sem registros não inventa nota', () => {
    const r = evolutionIndex(empty(), '2026-03-10', 7);
    expect(r.score).toBeNull();
    expect(r.used).toBe(0);
  });
  it('componentes sem dados ficam fora da média', () => {
    const d = empty();
    const h = rec({ name: 'Ler', days: [], target: 1 });
    d.habits = [h];
    d.habitLogs = ['2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09', '2026-03-10'].map((date) => rec({ habitId: h.id, date, count: 1 }));
    const r = evolutionIndex(d, '2026-03-10', 7);
    expect(r.used).toBe(1);
    expect(r.score).toBe(100);
    expect(r.parts.filter((p) => p.value == null).length).toBeGreaterThan(0);
  });
});

describe('revisão espaçada (SM-2)', () => {
  it('intervalos crescem com acertos e voltam a 1 no erro', () => {
    let s = review(newSrs(), 'bom', '2026-03-10');
    expect(s.interval).toBe(1);
    expect(s.due).toBe('2026-03-11');
    s = review(s, 'bom', '2026-03-11');
    expect(s.interval).toBe(6);
    s = review(s, 'bom', '2026-03-17');
    expect(s.interval).toBe(15);
    s = review(s, 'errei', '2026-04-01');
    expect(s).toMatchObject({ interval: 1, reps: 0, lapses: 1 });
    expect(s.ease).toBeGreaterThanOrEqual(1.3);
  });
});

describe('treinos', () => {
  const sess = (date: string, kg: number, reps: number, i: number) => rec({ date, status: 'concluido', planId: 'A', planName: 'A', exercises: [{ exId: 'supino', name: 'Supino', sets: [{ kg, reps, done: true }, { kg: 100, reps: 0, done: true }] }] }, i);
  it('1RM de Epley', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(80, 10)).toBeCloseTo(106.67, 1);
  });
  it('recordes ignoram séries sem repetições', () => {
    const pr = personalRecords([sess('2026-03-01', 60, 8, 1), sess('2026-03-03', 62.5, 8, 2)]).get('supino')!;
    expect(pr.kg).toBe(62.5);
    expect(pr.best1rmDate).toBe('2026-03-03');
  });
  it('novo recorde comparado com treinos anteriores', () => {
    const a = sess('2026-03-01', 60, 8, 1), b = sess('2026-03-03', 62.5, 6, 2);
    expect(newRecords(b, [a])).toEqual(['Supino: 62.5 kg (antes 60 kg)']);
    expect(newRecords(a, [])).toEqual([]);
  });
  it('ficha do dia: dia fixo ou rotação', () => {
    const plans = [rec({ name: 'A', order: 0, weekdays: [] }), rec({ name: 'B', order: 1, weekdays: [] })];
    expect(planForDay(plans, [], '2026-03-10')!.plan.name).toBe('A');
    const done = [rec({ date: '2026-03-09', status: 'concluido', planId: plans[0].id, planName: 'A', exercises: [] })];
    expect(planForDay(plans, done, '2026-03-10')!.plan.name).toBe('B');
    const fixed = [rec({ name: 'Peito', weekdays: [1] })]; // segunda
    expect(planForDay(fixed, [], '2026-03-09')!.plan.name).toBe('Peito');
    expect(planForDay(fixed, [], '2026-03-10')).toBeNull();
  });
  it('ritmo de corrida', () => {
    expect(pace(30, 5)).toBe('6:00 /km');
  });
});

describe('datas do casal', () => {
  it('mesversários pelo dia do mês e aniversário pelo MM-dd', () => {
    const out = coupleDates({ partnerName: 'K', partnerBirthday: '02-03', datingDay: 2, engagementDay: 1 } as any, '2026-01-15');
    const by = Object.fromEntries(out.map((x) => [x.key, x]));
    expect(by.namoro.date).toBe('2026-02-02');
    expect(by.noivado.date).toBe('2026-02-01');
    expect(by.niver.date).toBe('2026-02-03');
    expect(out[0].key).toBe('noivado');
  });
  it('mês curto usa o último dia', () => {
    expect(nextMonthly(31, '2026-02-10')).toBe('2026-02-28');
  });
});

describe('relatório do período', () => {
  it('sem registros, nenhuma seção inventada', () => {
    const r = periodReport(empty() as LifeData, '2026-03-01', '2026-03-07');
    expect(r.days).toBe(7);
    expect(r.finance).toBeNull();
    expect(r.sleep).toBeNull();
    expect(r.study.minutes).toBe(0);
    expect(r.habits.ratio).toBeNull();
  });
  it('soma estudos e gastos só dentro do período', () => {
    const d = empty();
    d.studySessions = [rec({ date: '2026-03-02', minutes: 50 }), rec({ date: '2026-02-27', minutes: 999 })];
    d.txs = [rec({ type: 'despesa', amount: 80, date: '2026-03-03', description: 'x', category: 'Lazer', paid: true }), rec({ type: 'despesa', amount: 500, date: '2026-03-20', description: 'y', paid: true })];
    const r = periodReport(d, '2026-03-01', '2026-03-07');
    expect(r.study.minutes).toBe(50);
    expect(r.finance!.spent).toBe(80);
  });
});

describe('assistente local', () => {
  it('sem lançamentos, não inventa valor', async () => {
    const a = await localAnswer('Quanto posso gastar este mês?', empty());
    expect(a.text).toMatch(/não há lançamentos/i);
  });
  it('responde quanto pode gastar com os lançamentos', async () => {
    const d = empty();
    const m = new Date().toISOString().slice(0, 7);
    d.txs = [rec({ type: 'receita', amount: 2000, date: m + '-01', description: 'Salário', paid: true }), rec({ type: 'despesa', amount: 500, date: m + '-01', description: 'Aluguel', category: 'Moradia', paid: true })];
    const a = await localAnswer('quanto posso gastar?', d);
    expect(a.text).toContain('1.500,00');
  });
  it('datas do casal pelo nome da parceira', async () => {
    const d = empty();
    d.profile = rec({ partnerName: 'Ana', engagementDay: 1 });
    const a = await localAnswer('quando é a próxima data com a ana?', d);
    expect(a.text).toMatch(/noivado/i);
  });
  it('pergunta desconhecida mostra o que sabe responder', async () => {
    const a = await localAnswer('qual a capital da França?', empty());
    expect(a.text).toMatch(/modo local/);
  });
});

describe('importar backup', () => {
  it('preenche campos vazios do perfil sem substituir o que já foi preenchido', async () => {
    const { setDoc, table } = await import('../db/db');
    const { importBackup } = await import('../db/backup');
    await setDoc('profile', { name: 'Nome daqui', onboarded: true });
    const old = { id: 'me', createdAt: 1, updatedAt: 1, name: 'Nome do arquivo', city: 'Cidade do arquivo', partnerName: 'Ana' };
    const r = await importBackup({ app: 'GC LIFE OS', version: 1, collections: { profile: [old] } });
    const p: any = await table('profile').get('me');
    expect(r.updated).toBe(1);
    expect(p.name).toBe('Nome daqui');
    expect(p.city).toBe('Cidade do arquivo');
    expect(p.partnerName).toBe('Ana');
  });
  it('recusa arquivo que não é backup do app', async () => {
    const { importBackup } = await import('../db/backup');
    await expect(importBackup({ foo: 1 })).rejects.toThrow(/não é um backup/);
  });
});
