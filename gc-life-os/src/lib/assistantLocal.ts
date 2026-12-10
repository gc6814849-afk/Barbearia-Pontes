/**
 * Modo local do GC Assistente: entende perguntas comuns por palavras-chave e
 * responde só com os registros do app. Funciona sem internet e sem chave de IA.
 */
import { addD, fmtShort, monthKey, today, weekRange, monthRange, fmtMonth } from './dates';
import { money, money0, norm, num, plural } from './format';
import * as A from './assistantData';

export interface LocalAnswer { text: string; links?: { label: string; to: string }[] }

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${Math.round(min % 60)} min` : ''}` : `${Math.round(min)} min`);
const when = (days: number) => (days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`);
const lines = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join('\n');

export const SUGGESTIONS = [
  'Quanto posso gastar este mês?',
  'Quais contas vencem esta semana?',
  'O que tenho hoje?',
  'Resumo da semana',
  'Para onde está indo meu dinheiro?',
  'Como estão meus estudos?',
  'Qual o treino de hoje?',
  'Próximas datas com a noiva',
];

const HELP: LocalAnswer = {
  text: lines(
    'Respondo só com o que está registrado no app. Experimente perguntar:',
    ...SUGGESTIONS.map((s) => '• ' + s),
    '• Como estão meus hábitos?',
    '• Como está meu sono?',
    '• Meu patrimônio',
    '• Buscar: (qualquer palavra)',
  ),
};

function money_(d: A.AData): LocalAnswer {
  const f = A.finance(d);
  if (!d.txs.length) return { text: 'Ainda não há lançamentos financeiros. Registre receitas e gastos para eu calcular quanto você pode gastar.', links: [{ label: 'Abrir Financeiro', to: '/financeiro' }] };
  return {
    text: lines(
      `**Você pode gastar até ${money(f.podeGastarAteFimDoMes)}** até o fim de ${fmtMonth(f.mes)}.`,
      `• Recebido: ${money(f.recebido)}${f.aReceber ? ` (+ ${money(f.aReceber)} a receber)` : ''}`,
      `• Gasto: ${money(f.gasto)}`,
      f.investido ? `• Investido: ${money(f.investido)}` : null,
      f.comprometido ? `• Ainda a pagar no mês: ${money(f.comprometido)}` : null,
      f.faltaGuardar ? `• Falta guardar para a meta: ${money(f.faltaGuardar)}` : null,
      f.diasDesdeUltimoLancamento != null && f.diasDesdeUltimoLancamento > 3 ? `Último lançamento em ${fmtShort(f.ultimoLancamento!)}. Se houve gastos depois disso, o valor real é menor.` : null,
    ),
    links: [{ label: 'Abrir Financeiro', to: '/financeiro' }],
  };
}

function where(d: A.AData): LocalAnswer {
  const f = A.finance(d);
  if (!f.gastosPorCategoria.length) return { text: `Nenhum gasto lançado em ${fmtMonth(f.mes)}.`, links: [{ label: 'Abrir Financeiro', to: '/financeiro' }] };
  return {
    text: lines(`**Para onde foi o dinheiro em ${fmtMonth(f.mes)}** (${money(f.gasto)} no total):`, ...f.gastosPorCategoria.slice(0, 8).map((c) => `• ${c.categoria}: ${money(c.valor)} (${c.parte}%)`)),
    links: [{ label: 'Ver detalhes', to: '/financeiro' }],
  };
}

function bills(d: A.AData): LocalAnswer {
  const f = A.finance(d);
  const open = f.contasFixas.filter((b) => b.status !== 'paga');
  const cards = f.cartoes.filter((c) => c.emAberto > 0);
  if (!open.length && !cards.length) return { text: d.bills.length || d.cards.length ? `Nada em aberto em ${fmtMonth(f.mes)}. Tudo pago.` : 'Nenhuma conta fixa ou cartão cadastrado.', links: [{ label: 'Abrir Financeiro', to: '/financeiro' }] };
  return {
    text: lines(
      `**Em aberto em ${fmtMonth(f.mes)}:**`,
      ...open.map((b) => `• ${b.nome}: ${money(b.valor)}, ${b.status === 'atrasada' ? `**venceu em ${fmtShort(b.vencimento)}**` : `vence ${when(b.diasParaVencer)} (${fmtShort(b.vencimento)})`}${b.variavel ? ' (valor variável)' : ''}`),
      ...cards.map((c) => `• Fatura ${c.nome}: ${money(c.emAberto)}, vence ${fmtShort(c.vencimento)}`),
    ),
    links: [{ label: 'Abrir Financeiro', to: '/financeiro' }],
  };
}

function balances(d: A.AData): LocalAnswer {
  const f = A.finance(d);
  if (!f.contas.length) return { text: 'Nenhuma conta cadastrada.', links: [{ label: 'Abrir Financeiro', to: '/financeiro' }] };
  return { text: lines('**Saldos pelas movimentações registradas:**', ...f.contas.map((a) => `• ${a.nome}: ${money(a.saldo)}`)), links: [{ label: 'Abrir Financeiro', to: '/financeiro' }] };
}

function wealth(d: A.AData): LocalAnswer {
  const w = A.wealth(d);
  if (!w.bens.length && !w.contas.length) return { text: 'Nenhum bem cadastrado em Patrimônio.', links: [{ label: 'Abrir Patrimônio', to: '/patrimonio' }] };
  const stale = w.bens.filter((b) => b.diasDesdeConfirmacao == null || b.diasDesdeConfirmacao > 90);
  const missing = w.bens.filter((b) => b.saldoDevedorDesconhecido);
  return {
    text: lines(
      `**Patrimônio líquido${w.patrimonioLiquidoIncompleto ? ' (incompleto)' : ''}: ${money0(w.patrimonioLiquido)}**`,
      missing.length ? `Falta o saldo devedor de: ${missing.map((b) => b.nome).join(', ')}. Sem ele, o valor acima está maior do que o real.` : null,
      `• Bens e saldos: ${money0(w.totalBens)}`,
      `• Dívidas: ${money0(w.dividas)}`,
      ...w.bens.map((b) => `• ${b.nome}: ${b.valor != null ? money0(b.valor) : 'sem valor'}${b.parcelasTotal ? ` · ${b.parcelasPagas ?? 0}/${b.parcelasTotal} parcelas` : ''}${b.saldoDevedorDesconhecido ? ' · saldo devedor não informado' : ''}`),
      stale.length ? `Confirme os valores de: ${stale.map((b) => b.nome).join(', ')} (nunca confirmados ou há mais de 90 dias).` : null,
    ),
    links: [{ label: 'Abrir Patrimônio', to: '/patrimonio' }],
  };
}

function agendaDay(d: A.AData, day: string, label: string): LocalAnswer {
  const a = A.agenda(d, day, day);
  const items = a.dias[0].itens.filter((i) => i.tipo !== 'rotina');
  const late = day === today() ? a.tarefasAtrasadas : [];
  if (!items.length && !late.length) return { text: `Nada marcado para ${label}.`, links: [{ label: 'Abrir Agenda', to: '/agenda' }] };
  return {
    text: lines(
      `**${label[0].toUpperCase() + label.slice(1)} (${fmtShort(day)}):**`,
      ...items.map((i) => `• ${i.hora ? i.hora + ' ' : ''}${i.titulo}${'concluida' in i && i.concluida ? ' ✓' : ''}`),
      late.length ? `Atrasadas: ${late.map((t) => t.titulo).join(', ')}.` : null,
    ),
    links: [{ label: 'Abrir Agenda', to: '/agenda' }],
  };
}

function habitsA(d: A.AData): LocalAnswer {
  const h = A.habits(d, 14);
  if (!h.habitos.length) return { text: 'Nenhum hábito cadastrado.', links: [{ label: 'Abrir Hábitos', to: '/habitos' }] };
  const today_ = h.habitos.filter((x) => x.valeHoje);
  return {
    text: lines(
      `**Hoje: ${today_.filter((x) => x.feitoHoje).length} de ${today_.length} feitos.**`,
      ...h.habitos.map((x) => `• ${x.nome}: ${x.taxa != null ? x.taxa + '% em 14 dias' : 'sem dias programados'}${x.sequenciaAtual ? ` · ${plural(x.sequenciaAtual, 'dia seguido', 'dias seguidos')}` : ''}${x.valeHoje && !x.feitoHoje ? ' · falta hoje' : ''}`),
    ),
    links: [{ label: 'Abrir Hábitos', to: '/habitos' }],
  };
}

function studiesA(d: A.AData): LocalAnswer {
  const s = A.studies(d);
  if (!s.trilhas.length && !d.studySessions.length) return { text: 'Nenhuma trilha ou sessão de estudo registrada.', links: [{ label: 'Abrir Estudos', to: '/estudos' }] };
  const goal = s.metaGeralMinSemana;
  return {
    text: lines(
      `**Nesta semana: ${hm(s.minutosNaSemana)}${goal ? ` de ${hm(goal)}` : ''}.** Hoje: ${hm(s.minutosHoje)}.`,
      ...s.trilhas.map((t) => `• ${t.nome}: ${hm(t.minutosNaSemana)} na semana${t.metaMinSemana ? ` / meta ${hm(t.metaMinSemana)}` : ''}${t.diasParaProva != null && t.diasParaProva >= 0 ? ` · prova em ${plural(t.diasParaProva, 'dia')}` : ''}`),
      s.flashcardsParaRevisar || s.conteudosParaRevisar.length ? `Para revisar hoje: ${plural(s.flashcardsParaRevisar, 'flashcard')} e ${plural(s.conteudosParaRevisar.length, 'conteúdo')}.` : null,
      s.simuladosRecentes[0] ? `Último simulado: ${s.simuladosRecentes[0].nome}, ${s.simuladosRecentes[0].aproveitamento}% (${fmtShort(s.simuladosRecentes[0].data)}).` : null,
    ),
    links: [{ label: 'Abrir Estudos', to: '/estudos' }],
  };
}

function trainingA(d: A.AData): LocalAnswer {
  const t = A.training(d);
  if (!t.fichas.length && !t.ultimosTreinos.length && !t.cardioRecente.length) return { text: 'Nenhuma ficha ou treino registrado ainda.', links: [{ label: 'Abrir Treinos', to: '/treinos' }] };
  const today_ = t.treinoDeHoje;
  return {
    text: lines(
      today_ ? ('emAndamento' in today_ ? `**Treino em andamento: ${today_.emAndamento}.**` : `**Hoje: ${today_.ficha}** (${today_.motivo}).`) : t.fichas.length ? '**Hoje é dia de descanso** pela sua agenda de fichas.' : null,
      `Treinos na semana: ${t.treinosNaSemana}${t.metaTreinosSemana ? ` de ${t.metaTreinosSemana}` : ''}.`,
      t.ultimosTreinos[0] ? `Último: ${t.ultimosTreinos[0].ficha} em ${fmtShort(t.ultimosTreinos[0].data)}, ${t.ultimosTreinos[0].series} séries.` : null,
      t.recordes.length ? `Maiores cargas: ${t.recordes.slice(0, 3).map((r) => `${r.exercicio} ${num(r.carga, 1)} kg × ${r.reps}`).join('; ')}.` : null,
    ),
    links: [{ label: 'Abrir Treinos', to: '/treinos' }],
  };
}

function healthA(d: A.AData): LocalAnswer {
  const h = A.health(d);
  return {
    text: lines(
      h.pesoAtual ? `**Peso: ${num(h.pesoAtual.kg, 1)} kg** (${fmtShort(h.pesoAtual.data)})${h.pesoHa4Semanas ? `, ${h.pesoAtual.kg - h.pesoHa4Semanas.kg >= 0 ? '+' : ''}${num(h.pesoAtual.kg - h.pesoHa4Semanas.kg, 1)} kg desde ${fmtShort(h.pesoHa4Semanas.data)}` : ''}.` : 'Nenhum peso registrado.',
      h.imc ? `IMC: ${num(h.imc, 1)}.` : null,
      h.metasNutricionais ? `Hoje: ${h.hoje.kcal} de ${h.metasNutricionais.kcal} kcal · proteína ${h.hoje.proteina}/${h.metasNutricionais.proteina} g.` : h.hoje.refeicoes ? `Hoje: ${h.hoje.kcal} kcal em ${plural(h.hoje.refeicoes, 'refeição', 'refeições')}. Metas nutricionais ainda não definidas.` : 'Nenhuma refeição registrada hoje.',
      `Água: ${num(h.hoje.aguaMl / 1000, 2)} L${h.hoje.metaAguaMl ? ` de ${num(h.hoje.metaAguaMl / 1000, 1)} L` : ''}.`,
    ),
    links: [{ label: 'Abrir Saúde', to: '/saude' }],
  };
}

function sleepA(d: A.AData): LocalAnswer {
  const s = A.sleep(d);
  if (!s.ultimaNoite) return { text: 'Nenhuma noite de sono registrada.', links: [{ label: 'Abrir Sono', to: '/sono' }] };
  return {
    text: lines(
      `**Última noite (${fmtShort(s.ultimaNoite.data)}): ${s.ultimaNoite.duracao}**, das ${s.ultimaNoite.deitou} às ${s.ultimaNoite.acordou}${s.ultimaNoite.qualidade ? `, qualidade ${s.ultimaNoite.qualidade}/5` : ''}.`,
      s.ultimos7Dias ? `Média de 7 dias: ${s.ultimos7Dias.mediaDuracao} em ${plural(s.ultimos7Dias.noites, 'noite')}${s.ultimos7Dias.mediaQualidade ? `, qualidade ${num(s.ultimos7Dias.mediaQualidade, 1)}/5` : ''}${s.metaHoras ? ` (meta ${s.metaHoras} h)` : ''}.` : null,
    ),
    links: [{ label: 'Abrir Sono', to: '/sono' }],
  };
}

function coupleA(d: A.AData): LocalAnswer {
  const r = A.relationship(d);
  if (!r.proximasDatas.length && !r.encontrosPlanejados.length) return { text: 'Nenhuma data do casal cadastrada. Preencha no Perfil o nome e as datas para eu acompanhar.', links: [{ label: 'Abrir Perfil', to: '/perfil' }] };
  return {
    text: lines(
      ...r.proximasDatas.slice(0, 4).map((x) => `• ${x.oQue}: ${fmtShort(x.data)} (${when(x.emDias)})`),
      r.encontrosPlanejados.length ? `Encontros planejados: ${r.encontrosPlanejados.slice(0, 3).map((e) => e.titulo + (e.data ? ` (${fmtShort(e.data)})` : '')).join(', ')}.` : 'Nenhum encontro planejado.',
      r.ultimoEncontro ? `Último encontro registrado: ${fmtShort(r.ultimoEncontro)}.` : null,
    ),
    links: [{ label: 'Abrir Relacionamento', to: '/relacionamento' }],
  };
}

function spiritualA(d: A.AData): LocalAnswer {
  const s = A.spiritual(d);
  const p = s.planoDeLeitura;
  return {
    text: lines(
      p ? `**${p.nome}: dia ${p.dia} de ${p.de}** (${p.progresso}% lido).` : 'Nenhum plano de leitura ativo.',
      p ? `Leitura de hoje: ${p.leituraDeHoje.map((c) => c.capitulo + (c.lido ? ' ✓' : '')).join(', ')}.` : null,
      p && p.capitulosAtrasados ? `${plural(p.capitulosAtrasados, 'capítulo atrasado', 'capítulos atrasados')}.` : null,
      `${plural(s.capitulosLidos7d, 'capítulo lido', 'capítulos lidos')} em 7 dias${s.diasSeguidosLendo ? ` · ${plural(s.diasSeguidosLendo, 'dia seguido', 'dias seguidos')}` : ''}.`,
      s.pedidosDeOracaoAbertos.length ? `Pedidos de oração em aberto: ${s.pedidosDeOracaoAbertos.length}.` : null,
      s.ultimoCulto ? `Último culto registrado: ${fmtShort(s.ultimoCulto)}.` : null,
    ),
    links: [{ label: 'Abrir Crescendo com Cristo', to: '/espiritual' }],
  };
}

function projectsA(d: A.AData): LocalAnswer {
  const p = A.projects(d);
  if (!p.projetos.length) return { text: 'Nenhum projeto cadastrado.', links: [{ label: 'Abrir Projetos', to: '/projetos' }] };
  return {
    text: lines('**Projetos** (caixa separado do pessoal):', ...p.projetos.map((x) => `• ${x.nome} (${x.status}): resultado ${money(x.resultado)}${x.etapas.total ? ` · ${x.etapas.feitas}/${x.etapas.total} etapas` : ''}${x.tarefasAbertas ? ` · ${plural(x.tarefasAbertas, 'tarefa aberta', 'tarefas abertas')}` : ''}`)),
    links: [{ label: 'Abrir Projetos', to: '/projetos' }],
  };
}

function goalsA(d: A.AData): LocalAnswer {
  const g = A.goals(d, 'ativo');
  if (!g.length) return { text: 'Nenhum objetivo ativo.', links: [{ label: 'Abrir Objetivos', to: '/metas' }] };
  return {
    text: lines('**Objetivos ativos:**', ...g.map((x) => `• ${x.titulo} (${x.area}): ${x.progresso}%${x.prazo ? ` · prazo ${fmtShort(x.prazo)}` : ''}${(x.diasSemAtualizar ?? 0) >= 30 ? ' · parado há 30+ dias' : ''}`)),
    links: [{ label: 'Abrir Objetivos', to: '/metas' }],
  };
}

function indexA(d: A.AData): LocalAnswer {
  const o = A.overview(d);
  return {
    text: lines(
      o.indiceDeEvolucao7d == null ? 'Ainda não há registros suficientes para o Índice de Evolução.' : `**Índice de Evolução (7 dias): ${o.indiceDeEvolucao7d}**`,
      ...o.componentesDoIndice.map((p) => `• ${p.area}: ${p.valor == null ? p.faltando || 'sem dados' : p.valor + '%'}${p.valor != null ? ` (${p.detalhe})` : ''}`),
    ),
    links: [{ label: 'Abrir Evolução', to: '/evolucao' }],
  };
}

function reportA(d: A.AData, start: string, end: string, label: string): LocalAnswer {
  const r = A.report(d, start, end);
  return {
    text: lines(
      `**${label}** (${fmtShort(start)} a ${fmtShort(end)})`,
      r.index.score != null ? `• Índice de Evolução: ${r.index.score}` : null,
      r.agenda.due || r.agenda.completed ? `• Tarefas concluídas: ${r.agenda.completed}` : null,
      r.habits.ratio != null ? `• Hábitos: ${Math.round(r.habits.ratio * 100)}% cumpridos` : null,
      r.finance ? `• Dinheiro: entrou ${money(r.finance.received)}, saiu ${money(r.finance.spent)}` : null,
      r.study.minutes ? `• Estudo: ${hm(r.study.minutes)} em ${plural(r.study.activeDays, 'dia')}` : null,
      r.training.sessions || r.training.cardioCount ? `• Treinos: ${r.training.sessions}${r.training.cardioCount ? ` + ${r.training.cardioCount} cardio` : ''}${r.training.prs.length ? ` · ${plural(r.training.prs.length, 'recorde')}` : ''}` : null,
      r.sleep ? `• Sono: média de ${hm(r.sleep.avgMin)}` : null,
      r.spiritual.chapters ? `• Bíblia: ${plural(r.spiritual.chapters, 'capítulo')}` : null,
      r.goalsDone.length ? `• Objetivos concluídos: ${r.goalsDone.join(', ')}` : null,
    ),
    links: [{ label: 'Abrir Relatórios', to: '/relatorios' }],
  };
}

export async function localAnswer(question: string, d: A.AData): Promise<LocalAnswer> {
  const q = norm(question);
  const partner = d.profile?.partnerName ? norm(d.profile.partnerName) : '';
  const t = today();

  if (/^\s*(buscar|procurar|achar)\b/.test(q)) {
    const term = question.replace(/^\s*\S+\s*:?\s*/, '');
    const r = await A.searchRecords(term);
    return r.resultados.length ? { text: lines(`**Encontrei ${plural(r.resultados.length, 'registro')}:**`, ...r.resultados.map((x) => `• ${x.titulo} (${x.tipo}${x.data ? ', ' + fmtShort(x.data) : ''})`)) } : { text: `Nada encontrado para "${term}".` };
  }
  if (has(q, 'para onde', 'onde gast', 'gastei', 'categoria', 'gastos do mes', 'meus gastos')) return where(d);
  if (has(q, 'posso gastar', 'quanto posso', 'sobra', 'sobrou', 'gastar')) return money_(d);
  if (has(q, 'boleto', 'vence', 'vencer', 'pagar', 'fatura', 'contas fixas', 'contas do mes', 'quais contas')) return bills(d);
  if (has(q, 'saldo', 'conta corrente', 'quanto tenho')) return balances(d);
  if (has(q, 'patrimonio', 'bens', 'lote', 'apartamento', 'imovel', 'moto', 'divida')) return wealth(d);
  if (has(q, 'habito')) return habitsA(d);
  if (has(q, 'estud', 'prova', 'pmmg', 'prf', 'cesec', 'revis', 'flashcard', 'simulado', 'pomodoro')) return studiesA(d);
  if (has(q, 'treino', 'academia', 'recorde', 'musculacao', 'corrida', 'cardio', 'ficha')) return trainingA(d);
  if (has(q, 'peso', 'imc', 'caloria', 'kcal', 'agua', 'dieta', 'comi', 'proteina', 'alimenta', 'nutri')) return healthA(d);
  if (has(q, 'sono', 'dormi', 'dormir')) return sleepA(d);
  if ((partner && q.includes(partner)) || has(q, 'noiva', 'namor', 'noivado', 'casal', 'encontro', 'aniversario', 'relacionamento')) return coupleA(d);
  if (has(q, 'biblia', 'leitura', 'oracao', 'orar', 'igreja', 'culto', 'espiritual', 'cristo', 'deus', 'devocional')) return spiritualA(d);
  if (has(q, 'projeto', 'arsenal')) return projectsA(d);
  if (has(q, 'meta', 'objetivo')) return goalsA(d);
  if (has(q, 'indice', 'evolu', 'como estou', 'como to', 'como eu to')) return indexA(d);
  if (has(q, 'amanha')) return agendaDay(d, addD(t, 1), 'amanhã');
  if (has(q, 'semana passada')) { const w = weekRange(addD(t, -7)); return reportA(d, w.start, w.end, 'Semana passada'); }
  if (has(q, 'semana')) { const w = weekRange(t); return reportA(d, w.start, t, 'Esta semana'); }
  if (has(q, 'mes passado')) { const m = monthRange(monthKey(addD(monthRange(monthKey()).start, -1))); return reportA(d, m.start, m.end, 'Mês passado'); }
  if (has(q, ' mes', 'mes ', 'mensal')) { const m = monthRange(monthKey()); return reportA(d, m.start, t, 'Este mês'); }
  if (has(q, 'hoje', 'agenda', 'compromisso', 'tarefa', 'fazer')) return agendaDay(d, t, 'hoje');
  if (has(q, 'resumo', 'como foi')) { const w = weekRange(t); return reportA(d, w.start, t, 'Esta semana'); }
  if (has(q, 'oi', 'ola', 'ajuda', 'o que voce', 'o que vc', 'bom dia', 'boa tarde', 'boa noite')) return HELP;

  // Última tentativa: procurar a frase nos registros
  const r = await A.searchRecords(question, 10);
  if (r.resultados.length) return { text: lines(`Não entendi a pergunta, mas encontrei estes registros com esse texto:`, ...r.resultados.map((x) => `• ${x.titulo} (${x.tipo}${x.data ? ', ' + fmtShort(x.data) : ''})`)) };
  return { text: lines('Não consegui responder isso no modo local.', HELP.text) };
}
