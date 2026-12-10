/**
 * Consultas SOMENTE LEITURA para o GC Assistente.
 * Cada função devolve um objeto simples, montado apenas com registros existentes.
 * Nada aqui grava, altera ou apaga dados. O Diário nunca é incluído (é privado).
 */
import { all, table, type Rec } from '../db/db';
import { loadLife, type LifeData } from './useLife';
import { addD, ageOn, daysBetween, dow, fmtFull, lastNDays, monthKey, today, weekdayLong, weekRange } from './dates';
import { avg, norm, sum } from './format';
import { itemsForDay, overdueTasks } from './agenda';
import { coupleDates } from './couple';
import { COLLECTION_INFO, TEXT_KEYS, recordTitle } from './records';
import { accountBalance, billAppliesTo, billStatus, budgetUsage, financeAlerts, invoice, monthSummary, netWorth } from '../calc/finance';
import { evolutionIndex, sleepMinutes } from '../calc/evolution';
import { doneOn, isScheduled, logIndex, streak } from '../calc/habits';
import { finished, personalRecords, planForDay, sessionSets, sessionVolume } from '../calc/workout';
import { projectMoney } from '../calc/projectMoney';
import { periodReport } from '../calc/report';
import { chapterId, chapterLabel, planDay } from '../content/bible';
import type { Goal } from '../types';
import { areaLabel } from '../types';

export type AData = LifeData & { studyItems: Rec[] };

export async function loadAssistantData(): Promise<AData> {
  const [life, studyItems] = await Promise.all([loadLife(), all('studyItems')]);
  return { ...life, studyItems };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const pctN = (v: number | null | undefined) => (v == null ? null : Math.round(v * 100));
const ago = (ts?: number) => (ts ? daysBetween(new Date(ts).toISOString().slice(0, 10), today()) : null);
const hm = (min: number) => `${Math.floor(min / 60)}h${String(Math.round(min % 60)).padStart(2, '0')}`;

export function goalProgress(g: Goal) {
  if (g.status === 'concluido') return 1;
  if (g.kind === 'checklist') {
    const m = g.milestones || [];
    return m.length ? m.filter((x) => x.done).length / m.length : 0;
  }
  return g.target ? Math.max(0, Math.min(1, (Number(g.current) || 0) / g.target)) : 0;
}

/* ---------- Áreas ---------- */

export function agenda(d: AData, start = today(), end = start) {
  const span = Math.min(31, Math.max(0, daysBetween(start, end)));
  const days = Array.from({ length: span + 1 }, (_, i) => addD(start, i));
  return {
    periodo: { inicio: start, fim: end },
    dias: days.map((day) => ({
      data: day,
      diaSemana: weekdayLong[dow(day)],
      itens: itemsForDay(day, d, { routine: true, done: true }).map((it) => ({
        tipo: it.kind === 'task' ? 'tarefa' : it.kind === 'event' ? 'compromisso' : 'rotina',
        titulo: it.title,
        hora: it.time || null,
        fim: 'end' in it ? it.end || null : null,
        ...(it.kind === 'task' ? { concluida: !!it.task.done, atrasada: it.late, prioridade: it.task.priority === 1 ? 'alta' : it.task.priority === 2 ? 'média' : 'normal' } : {}),
        ...(it.kind === 'event' && it.event.location ? { local: it.event.location } : {}),
      })),
    })),
    tarefasAtrasadas: overdueTasks(d.tasks).map((t) => ({ titulo: t.title, venceuEm: t.due })),
    tarefasSemData: d.tasks.filter((t) => !t.done && !t.due).length,
  };
}

export function finance(d: AData, month = monthKey()) {
  const s = monthSummary(month, { ...d, savingsGoal: d.settings?.monthlySavingsGoal });
  const alertDays = d.settings?.billAlertDays ?? 3;
  const lastTx = d.txs.reduce((m, t) => (t.date > m ? t.date : m), '');
  return {
    mes: month,
    aviso: 'Valores calculados apenas a partir dos lançamentos registrados no app. Se algo não foi lançado, não aparece aqui.',
    ultimoLancamento: lastTx || null,
    diasDesdeUltimoLancamento: lastTx ? daysBetween(lastTx, today()) : null,
    recebido: r2(s.received),
    aReceber: r2(s.expectedIncome),
    gasto: r2(s.spent),
    investido: r2(s.invested),
    sobrou: r2(s.left),
    comprometido: r2(s.committed),
    itensComprometidos: s.committedItems.map((c) => ({ ...c, amount: r2(c.amount) })),
    metaDeGuardar: s.savingsGoal || null,
    faltaGuardar: r2(s.savingsStillToDo),
    podeGastarAteFimDoMes: s.canSpend,
    gastosPorCategoria: s.byCategory.map((c) => ({ categoria: c.category, valor: r2(c.amount), parte: s.spent ? pctN(c.amount / s.spent) : null })),
    gastoNoCartao: r2(s.cardSpent),
    contasFixas: d.bills.filter((b) => b.active !== false && billAppliesTo(b, month)).map((b) => {
      const st = billStatus(b, month, d.payments, alertDays);
      return { nome: b.name, valor: b.amount, vencimento: st.due, status: st.status, diasParaVencer: st.daysLeft, variavel: !!b.variable };
    }).sort((a, b) => a.vencimento.localeCompare(b.vencimento)),
    contas: d.accounts.filter((a) => !a.archived).map((a) => ({ nome: a.name, tipo: a.type, saldo: accountBalance(a, d.txs) })),
    cartoes: d.cards.map((c) => { const i = invoice(c, d.txs, month); return { nome: c.name, faturaDoMes: r2(i.total), emAberto: i.open, vencimento: i.due, limite: c.limit ?? null }; }),
    limitesPorCategoria: budgetUsage(d.budgets, s).map((u) => ({ categoria: u.category, limite: u.limit, gasto: r2(u.spent), uso: pctN(u.ratio) })),
    alertas: financeAlerts(d, month).map((a) => a.text),
  };
}

export function goals(d: AData, status: 'ativo' | 'concluido' | 'pausado' | 'todos' = 'ativo') {
  return d.goals.filter((g) => status === 'todos' || g.status === status).map((g) => ({
    titulo: g.title,
    area: areaLabel(g.area),
    status: g.status,
    progresso: pctN(goalProgress(g)),
    ...(g.kind === 'numeric' ? { atual: g.current ?? null, alvo: g.target ?? null, unidade: g.unit || null } : { etapas: (g.milestones || []).map((m) => ({ titulo: m.title, feita: m.done })) }),
    prazo: g.targetDate || null,
    porque: g.why || null,
    diasSemAtualizar: ago(g.updatedAt),
    concluidaEm: g.completedAt || null,
  }));
}

export function habits(d: AData, nDays = 14) {
  const idx = logIndex(d.habitLogs);
  const days = lastNDays(nDays);
  const t = today();
  return {
    hoje: t,
    habitos: d.habits.filter((h) => !h.archived).map((h) => {
      const sch = days.filter((x) => isScheduled(h, x));
      const done = sch.filter((x) => doneOn(idx, h, x)).length;
      return { nome: h.name, valeHoje: isScheduled(h, t), feitoHoje: doneOn(idx, h, t), sequenciaAtual: streak(h, idx), feitos: done, programados: sch.length, taxa: sch.length ? pctN(done / sch.length) : null };
    }),
    janelaDias: nDays,
  };
}

export function studies(d: AData) {
  const t = today();
  const wk = weekRange(t);
  const inWeek = d.studySessions.filter((s) => s.date >= wk.start && s.date <= wk.end);
  const last30 = d.studySessions.filter((s) => s.date >= addD(t, -29));
  const subj = (id?: string) => d.subjects.find((s) => s.id === id)?.name || 'Sem matéria';
  const by = new Map<string, number>();
  last30.forEach((s) => by.set(subj(s.subjectId), (by.get(subj(s.subjectId)) || 0) + (Number(s.minutes) || 0)));
  return {
    trilhas: d.studyTracks.filter((x) => !x.archived).map((x) => ({ nome: x.name, prova: x.examDate || null, diasParaProva: x.examDate ? daysBetween(t, x.examDate) : null, metaMinSemana: x.goalMinWeek || null, minutosNaSemana: sum(inWeek.filter((s) => s.trackId === x.id).map((s) => Number(s.minutes) || 0)) })),
    minutosHoje: sum(d.studySessions.filter((s) => s.date === t).map((s) => Number(s.minutes) || 0)),
    minutosNaSemana: sum(inWeek.map((s) => Number(s.minutes) || 0)),
    metaGeralMinSemana: d.settings?.studyGoalMinWeek || null,
    minutosPorMateria30d: [...by.entries()].map(([materia, minutos]) => ({ materia, minutos })).sort((a, b) => b.minutos - a.minutos),
    flashcardsParaRevisar: d.flashcards.filter((c) => c.due && c.due <= t).length,
    conteudosParaRevisar: d.studyItems.filter((i) => i.nextReview && i.nextReview <= t).map((i) => i.name).slice(0, 20),
    conteudos: { pendentes: d.studyItems.filter((i) => i.status === 'pendente').length, estudando: d.studyItems.filter((i) => i.status === 'estudando').length, concluidos: d.studyItems.filter((i) => i.status === 'concluido').length },
    simuladosRecentes: [...d.simulados].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map((s) => ({ nome: s.name, data: s.date, acertos: s.correct, total: s.total, aproveitamento: s.total ? pctN(s.correct / s.total) : null })),
  };
}

export function training(d: AData) {
  const t = today();
  const wk = weekRange(t);
  const done = finished(d.workoutSessions);
  const plan = planForDay(d.workoutPlans, d.workoutSessions, t);
  const live = d.workoutSessions.find((s) => s.status === 'andamento');
  const prs = [...personalRecords(d.workoutSessions).values()].sort((a, b) => b.best1rm - a.best1rm).slice(0, 12);
  return {
    fichas: d.workoutPlans.filter((p) => !p.archived).map((p) => ({ nome: p.name, dias: (p.weekdays || []).map((w: number) => weekdayLong[w]), exercicios: (p.exercises || []).map((e: Rec) => e.name) })),
    treinoDeHoje: live ? { emAndamento: live.planName || 'Treino livre' } : plan ? { ficha: plan.plan.name, motivo: plan.why } : null,
    treinosNaSemana: done.filter((s) => s.date >= wk.start && s.date <= wk.end).length + d.cardio.filter((c) => c.date >= wk.start && c.date <= wk.end).length,
    metaTreinosSemana: d.settings?.workoutsPerWeek || null,
    ultimosTreinos: [...done].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((s) => ({ data: s.date, ficha: s.planName || 'Livre', series: sessionSets(s), volumeKg: Math.round(sessionVolume(s)), minutos: s.durationMin || null })),
    recordes: prs.map((p) => ({ exercicio: p.name, carga: p.kg, reps: p.reps, data: p.date, uma_rm_estimada: r1(p.best1rm) })),
    cardioRecente: [...d.cardio].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((c) => ({ data: c.date, tipo: c.kind, km: c.km ?? null, minutos: c.minutes ?? null })),
  };
}

export function health(d: AData) {
  const t = today();
  const ws = [...d.weights].sort((a, b) => a.date.localeCompare(b.date));
  const last = ws[ws.length - 1];
  const before = last ? [...ws].reverse().find((w) => w.date <= addD(last.date, -28)) : undefined;
  const h = Number(d.profile?.heightCm) || 0;
  const mealsT = d.meals.filter((m) => m.date === t);
  const p = d.nutritionPlan;
  return {
    pesoAtual: last ? { kg: last.kg, data: last.date } : null,
    pesoHa4Semanas: before ? { kg: before.kg, data: before.date } : null,
    alturaCm: h || null,
    imc: last && h ? r1(last.kg / (h / 100) ** 2) : null,
    metasNutricionais: p && p.kcal ? { kcal: p.kcal, proteina: p.protein, carboidrato: p.carbs, gordura: p.fat, objetivo: p.goalLabel || null, definidasEm: p.calculatedAt || null } : null,
    hoje: {
      refeicoes: mealsT.length,
      kcal: Math.round(sum(mealsT.map((m) => m.kcal || 0))),
      proteina: Math.round(sum(mealsT.map((m) => m.protein || 0))),
      carboidrato: Math.round(sum(mealsT.map((m) => m.carbs || 0))),
      gordura: Math.round(sum(mealsT.map((m) => m.fat || 0))),
      aguaMl: sum(d.water.filter((w) => w.date === t).map((w) => w.ml || 0)),
      metaAguaMl: d.settings?.waterGoalMl || null,
    },
    aviso: 'Sem dados registrados, não há meta ou estimativa: o app não inventa valores.',
  };
}

export function sleep(d: AData) {
  const sl = [...d.sleep].sort((a, b) => b.date.localeCompare(a.date));
  const week = sl.filter((s) => s.date >= addD(today(), -6));
  const q = week.filter((s) => s.quality);
  return {
    metaHoras: d.settings?.sleepTargetH || null,
    ultimaNoite: sl[0] ? { data: sl[0].date, deitou: sl[0].bed, acordou: sl[0].wake, duracao: hm(sleepMinutes(sl[0])), qualidade: sl[0].quality || null, energia: sl[0].energy || null } : null,
    ultimos7Dias: week.length ? { noites: week.length, mediaDuracao: hm(avg(week.map(sleepMinutes))), mediaQualidade: q.length ? r1(avg(q.map((s) => s.quality))) : null } : null,
    registrosNoTotal: sl.length,
  };
}

export function relationship(d: AData) {
  const t = today();
  const c = d.couple;
  return {
    parceira: d.profile?.partnerName || null,
    proximasDatas: coupleDates(d.profile).map((x) => ({ data: x.date, oQue: x.label, emDias: x.days })),
    encontrosPlanejados: c.filter((x) => x.kind === 'encontro' && !x.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).map((x) => ({ titulo: x.title, data: x.date || null })),
    ultimoEncontro: c.filter((x) => x.kind === 'encontro' && x.done).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0]?.date || null,
    ideiasDePresente: c.filter((x) => x.kind === 'presente' && !x.done).map((x) => x.title),
    metasDoCasal: c.filter((x) => x.kind === 'meta').map((x) => ({ titulo: x.title, guardado: sum((x.contributions || []).map((k: Rec) => Number(k.amount) || 0)), alvo: x.target ?? x.amount ?? null, concluida: !!x.done })),
    momentosUltimos30d: c.filter((x) => x.kind === 'momento' && x.date && x.date >= addD(t, -29)).length,
    aviso: 'Dinheiro das metas do casal fica separado das finanças pessoais.',
  };
}

export function spiritual(d: AData) {
  const t = today();
  const plan = d.spiritual.filter((s) => s.kind === 'plano' && s.active).sort((a, b) => b.createdAt - a.createdAt)[0];
  const read = new Set(d.bibleReads.map((r) => r.id));
  const pd = plan ? planDay(plan.planId, plan.start) : null;
  const days = new Set(d.bibleReads.map((r) => r.date));
  let streakN = 0;
  for (let x = days.has(t) ? t : addD(t, -1); days.has(x); x = addD(x, -1)) streakN++;
  const church = d.spiritual.filter((s) => s.kind === 'culto').sort((a, b) => b.date.localeCompare(a.date));
  return {
    planoDeLeitura: pd ? { nome: pd.plan.name, dia: pd.day, de: pd.plan.days, leituraDeHoje: pd.today.map((c) => ({ capitulo: chapterLabel(c), lido: read.has(chapterId(c)) })), capitulosAtrasados: pd.all.slice(0, pd.expectedByNow).filter((c) => !read.has(chapterId(c))).length, progresso: pctN(pd.all.filter((c) => read.has(chapterId(c))).length / pd.total) } : null,
    capitulosLidos7d: d.bibleReads.filter((r) => r.date >= addD(t, -6)).length,
    diasSeguidosLendo: streakN,
    pedidosDeOracaoAbertos: d.spiritual.filter((s) => s.kind === 'pedido' && !s.answered).map((s) => s.title),
    oracoesRegistradas7d: d.spiritual.filter((s) => s.kind === 'oracao' && s.date >= addD(t, -6)).length,
    ultimoCulto: church[0]?.date || null,
    cultosUltimos30d: church.filter((s) => s.date >= addD(t, -29)).length,
  };
}

export function projects(d: AData) {
  return {
    aviso: 'O caixa de cada projeto é separado do dinheiro pessoal.',
    projetos: d.projects.map((p) => {
      const m = projectMoney(d.projectEntries.filter((e) => e.projectId === p.id));
      const tasks = d.tasks.filter((t) => t.projectId === p.id);
      return { nome: p.name, status: p.status, prazo: p.deadline || null, objetivo: p.objective || null, etapas: { feitas: (p.stages || []).filter((s) => s.done).length, total: (p.stages || []).length }, tarefasAbertas: tasks.filter((t) => !t.done).length, receitas: r2(m.rec), despesas: r2(m.exp), investido: r2(m.inv), resultado: r2(m.result), investimentoPlanejado: p.plannedInvestment ?? null };
    }),
  };
}

export function wealth(d: AData) {
  const nw = netWorth(d);
  return {
    aviso: 'Valores de bens e saldos devedores são os informados no app. Bem com "valoresConfirmadosEm" nulo nunca teve os valores confirmados; com mais de 90 dias, peça para confirmar. Se "patrimonioLiquidoIncompleto" for true, falta o saldo devedor de algum bem parcelado e o patrimônio líquido está superestimado: diga isso junto com o número.',
    bens: d.assets.map((a) => {
      const row = nw.assetsRows.find((r) => r.id === a.id);
      return { nome: a.name, tipo: a.type, valor: row?.value ?? null, baseDoValor: row?.basis ?? null, valorDeAquisicao: a.acquisitionValue ?? null, entrada: a.downPayment ?? null, parcela: a.installmentValue ?? null, parcelasPagas: a.installmentsPaid ?? null, parcelasTotal: a.installmentsTotal ?? null, saldoDevedor: a.outstandingBalance ?? null, saldoDevedorDesconhecido: !!row?.unknownDebt, atualizadoHaDias: ago(a.updatedAt), valoresConfirmadosEm: a.lastConfirmed ?? null, diasDesdeConfirmacao: a.lastConfirmed ? daysBetween(a.lastConfirmed, today()) : null };
    }),
    contas: nw.accountsRows.map((r) => ({ nome: r.name, saldo: r.value })),
    dividaCartoes: r2(nw.cardDebt),
    totalBens: r2(nw.totalAssets),
    dividas: r2(nw.debts),
    patrimonioLiquido: r2(nw.net),
    patrimonioLiquidoIncompleto: nw.assetsRows.some((r) => r.unknownDebt),
  };
}

export function overview(d: AData) {
  const t = today();
  const p = d.profile;
  const idx = evolutionIndex(d);
  const ag = itemsForDay(t, d, { routine: false, done: true });
  const hb = habits(d, 1).habitos.filter((h) => h.valeHoje);
  return {
    hoje: t,
    diaSemana: weekdayLong[dow(t)],
    nome: p?.name || null,
    idade: p?.birthDate ? ageOn(p.birthDate) : null,
    indiceDeEvolucao7d: idx.score, // já vem de 0 a 100
    componentesDoIndice: idx.parts.map((x) => ({ area: x.label, valor: pctN(x.value), detalhe: x.detail, faltando: x.missing || null })),
    agendaHoje: ag.map((it) => ({ titulo: it.title, hora: it.time || null, tipo: it.kind === 'task' ? 'tarefa' : 'compromisso', ...(it.kind === 'task' ? { concluida: !!it.task.done } : {}) })),
    tarefasAtrasadas: overdueTasks(d.tasks).length,
    habitosHoje: { feitos: hb.filter((h) => h.feitoHoje).length, total: hb.length, pendentes: hb.filter((h) => !h.feitoHoje).map((h) => h.nome) },
    alertasFinanceiros: financeAlerts(d).map((a) => a.text),
    proximasDatasDoCasal: coupleDates(p).filter((x) => x.days <= 30).map((x) => ({ data: x.date, oQue: x.label, emDias: x.days })),
  };
}

export function report(d: AData, start: string, end: string) {
  const r = periodReport(d, start, end);
  return {
    ...r,
    index: { score: r.index.score, parts: r.index.parts.map((x) => ({ area: x.label, valor: pctN(x.value), detalhe: x.detail })) },
    journal: { entries: r.journal.entries }, // conteúdo do diário é privado
  };
}

/** Busca por texto em todos os módulos, exceto Diário (privado) e anexos. */
export async function searchRecords(query: string, limit = 25) {
  const q = norm(query.trim());
  if (q.length < 2) return { resultados: [], aviso: 'Use ao menos 2 letras.' };
  const words = q.split(/\s+/);
  const out: { tipo: string; titulo: string; data: string | null }[] = [];
  for (const [c, info] of Object.entries(COLLECTION_INFO)) {
    if (c === 'journal' || !info) continue;
    for (const r of await table(c as any).toArray()) {
      if (r.deleted) continue;
      const text = norm(TEXT_KEYS.map((k) => (typeof r[k] === 'string' ? r[k] : '')).join(' '));
      if (words.every((w) => text.includes(w))) out.push({ tipo: info.label, titulo: recordTitle(r), data: r.date || r.due || null });
      if (out.length >= limit) return { resultados: out };
    }
  }
  return { resultados: out };
}

export const fmtDate = (s?: string | null) => (s ? fmtFull(s) : '—');
