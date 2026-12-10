/**
 * Modo IA do GC Assistente (opcional), usando a chave da Anthropic do próprio usuário,
 * guardada só neste aparelho. A IA só tem ferramentas de LEITURA. A única ferramenta
 * "de ação" é propor_tarefa, que apenas mostra uma sugestão: nada é gravado sem o
 * toque do usuário no botão de confirmação.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { dow, fmtFull, today, weekdayLong } from './dates';
import * as A from './assistantData';

export const AI_MODEL = 'claude-opus-5-5';

type Msg = Anthropic.Beta.BetaMessageParam;
type Tool = Anthropic.Beta.BetaTool;

export interface TaskProposal { id: string; title: string; due?: string; dueTime?: string; notes?: string }

const AREA_LABEL: Record<string, string> = {
  resumo_de_hoje: 'Resumo de hoje', agenda: 'Agenda', financas: 'Finanças', patrimonio: 'Patrimônio', objetivos: 'Objetivos', habitos: 'Hábitos', estudos: 'Estudos',
  treinos: 'Treinos', saude_nutricao: 'Saúde e nutrição', sono: 'Sono', relacionamento: 'Relacionamento', vida_espiritual: 'Vida espiritual', projetos: 'Projetos',
  relatorio_periodo: 'Relatório', buscar_registros: 'Busca', propor_tarefa: 'Sugestão de tarefa',
};
export const toolLabel = (name: string) => AREA_LABEL[name] || name;

const DATE = { type: 'string', description: 'Data no formato AAAA-MM-DD' } as const;
const none = { type: 'object', properties: {}, additionalProperties: false } as const;
const t = (name: string, description: string, input_schema: Tool['input_schema'] = none as any): Tool => ({ name, description, input_schema, eager_input_streaming: true });

const TOOLS: Tool[] = [
  t('resumo_de_hoje', 'Visão geral de hoje: Índice de Evolução dos últimos 7 dias com componentes, agenda do dia, tarefas atrasadas, hábitos pendentes, alertas financeiros e datas do casal nos próximos 30 dias. Bom ponto de partida para perguntas gerais.'),
  t('agenda', 'Tarefas, compromissos e blocos de rotina por dia num intervalo (até 31 dias), além de tarefas atrasadas.', { type: 'object', properties: { inicio: DATE, fim: DATE }, required: ['inicio', 'fim'], additionalProperties: false }),
  t('financas', 'Finanças pessoais de um mês: recebido, gasto, investido, quanto ainda pode gastar, gastos por categoria, contas fixas com status, saldos, faturas, limites e alertas. Inclui a data do último lançamento para avaliar se os dados estão atualizados. Não inclui dinheiro de projetos nem de metas do casal.', { type: 'object', properties: { mes: { type: 'string', description: 'Mês no formato AAAA-MM. Padrão: mês atual.' } }, additionalProperties: false }),
  t('patrimonio', 'Bens (imóveis, veículos, investimentos), parcelas, saldos devedores informados, dívidas e patrimônio líquido, com quantos dias cada bem está sem atualização.'),
  t('objetivos', 'Objetivos do usuário com área, progresso, prazo, etapas e motivo.', { type: 'object', properties: { status: { type: 'string', enum: ['ativo', 'concluido', 'pausado', 'todos'] } }, additionalProperties: false }),
  t('habitos', 'Hábitos com o que vale hoje, o que foi feito, sequência atual e taxa de cumprimento numa janela de dias.', { type: 'object', properties: { dias: { type: 'integer', minimum: 1, maximum: 90, description: 'Janela em dias (padrão 14).' } }, additionalProperties: false }),
  t('estudos', 'Trilhas de estudo (ex.: CESEC, PMMG, PRF) com data de prova e meta semanal, minutos estudados, tempo por matéria, revisões pendentes e simulados recentes.'),
  t('treinos', 'Fichas de treino, treino previsto para hoje, treinos na semana e meta, últimos treinos, maiores cargas e cardio recente.'),
  t('saude_nutricao', 'Peso atual e de 4 semanas antes, altura, IMC, metas nutricionais definidas pelo usuário e o que foi registrado hoje (refeições, macros, água).'),
  t('sono', 'Última noite de sono e médias dos últimos 7 dias (duração e qualidade), com a meta de horas.'),
  t('relacionamento', 'Próximas datas do casal (aniversário, mesversários), encontros planejados, último encontro, ideias de presente e metas do casal (dinheiro separado das finanças pessoais).'),
  t('vida_espiritual', 'Plano de leitura bíblica (dia, leitura de hoje, atrasos, progresso), capítulos lidos, dias seguidos, pedidos de oração em aberto e cultos.'),
  t('projetos', 'Projetos com status, etapas, tarefas abertas e caixa próprio (receitas, despesas, investimento, resultado), separado do dinheiro pessoal.'),
  t('relatorio_periodo', 'Relatório de um período qualquer: índice, tarefas, hábitos, finanças, estudos, treinos, saúde, sono, vida espiritual, relacionamento, projetos e objetivos concluídos.', { type: 'object', properties: { inicio: DATE, fim: DATE }, required: ['inicio', 'fim'], additionalProperties: false }),
  t('buscar_registros', 'Busca por texto em todos os módulos (exceto o Diário, que é privado). Retorna tipo, título e data dos registros encontrados.', { type: 'object', properties: { texto: { type: 'string', minLength: 2 } }, required: ['texto'], additionalProperties: false }),
  t('propor_tarefa', 'Mostra ao usuário uma sugestão de tarefa com um botão para ele adicionar à agenda, se quiser. NÃO cria a tarefa. Use só quando o usuário pedir para lembrar ou agendar algo, ou aceitar uma sugestão sua.', { type: 'object', properties: { titulo: { type: 'string', minLength: 2 }, data: DATE, hora: { type: 'string', description: 'HH:mm' }, observacao: { type: 'string' } }, required: ['titulo'], additionalProperties: false }),
];

function systemPrompt(name?: string | null) {
  const d = today();
  return [
    `Você é o GC Assistente, dentro do GC Life OS, o app pessoal de organização de vida${name ? ` de ${name}` : ''}.`,
    'Responda em português do Brasil, de forma direta e curta: a leitura é no celular. Use listas curtas quando ajudar.',
    'Antes de afirmar qualquer número, data ou fato da vida do usuário, consulte as ferramentas. Nunca invente registros, valores ou metas. Se algo não estiver registrado, diga isso e indique em qual módulo do app registrar.',
    'Você só lê dados. Não pode criar, alterar, pagar ou apagar nada. Se o usuário pedir uma ação, explique onde fazer no app; para lembretes e tarefas, use propor_tarefa, que só mostra uma sugestão para ele confirmar.',
    'Finanças: os valores refletem só o que foi lançado. Quando o último lançamento for antigo, avise que o número pode estar desatualizado. Dinheiro de projetos e de metas do casal é separado do pessoal; não misture.',
    'Saúde e treino: não crie metas físicas ou alimentares sem os dados necessários (peso, altura, idade, nível de atividade); peça o que faltar. Não faça diagnóstico médico.',
    'O Diário é privado e você não tem acesso ao conteúdo dele.',
    `Hoje é ${weekdayLong[dow(d)]}, ${fmtFull(d)} (${d}). Datas para o usuário: formato dd/mm.`,
  ].join('\n');
}

/* ---------- Validação das entradas (a API não valida com eager_input_streaming) ---------- */
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const isMonth = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}$/.test(s);
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function validate(name: string, input: unknown): string | null {
  if (!isObj(input)) return 'entrada deve ser um objeto';
  const i = input;
  switch (name) {
    case 'agenda': case 'relatorio_periodo':
      if (!isDate(i.inicio) || !isDate(i.fim)) return 'inicio e fim devem ser AAAA-MM-DD';
      if ((i.fim as string) < (i.inicio as string)) return 'fim antes de inicio';
      return null;
    case 'financas': return i.mes == null || isMonth(i.mes) ? null : 'mes deve ser AAAA-MM';
    case 'objetivos': return i.status == null || ['ativo', 'concluido', 'pausado', 'todos'].includes(i.status as string) ? null : 'status inválido';
    case 'habitos': return i.dias == null || (Number.isInteger(i.dias) && (i.dias as number) >= 1 && (i.dias as number) <= 90) ? null : 'dias deve ser inteiro de 1 a 90';
    case 'buscar_registros': return typeof i.texto === 'string' && i.texto.trim().length >= 2 ? null : 'texto com ao menos 2 letras';
    case 'propor_tarefa':
      if (typeof i.titulo !== 'string' || i.titulo.trim().length < 2) return 'titulo obrigatório';
      if (i.data != null && !isDate(i.data)) return 'data deve ser AAAA-MM-DD';
      if (i.hora != null && !(typeof i.hora === 'string' && /^\d{2}:\d{2}$/.test(i.hora))) return 'hora deve ser HH:mm';
      return null;
    default: return TOOLS.some((x) => x.name === name) ? null : 'ferramenta desconhecida';
  }
}

async function runTool(name: string, i: Record<string, any>, proposals: TaskProposal[]): Promise<unknown> {
  const d = await A.loadAssistantData(); // sempre os dados mais recentes
  switch (name) {
    case 'resumo_de_hoje': return A.overview(d);
    case 'agenda': return A.agenda(d, i.inicio, i.fim);
    case 'financas': return A.finance(d, i.mes || undefined);
    case 'patrimonio': return A.wealth(d);
    case 'objetivos': return A.goals(d, i.status || 'ativo');
    case 'habitos': return A.habits(d, i.dias || 14);
    case 'estudos': return A.studies(d);
    case 'treinos': return A.training(d);
    case 'saude_nutricao': return A.health(d);
    case 'sono': return A.sleep(d);
    case 'relacionamento': return A.relationship(d);
    case 'vida_espiritual': return A.spiritual(d);
    case 'projetos': return A.projects(d);
    case 'relatorio_periodo': return A.report(d, i.inicio, i.fim);
    case 'buscar_registros': return A.searchRecords(i.texto);
    case 'propor_tarefa': {
      proposals.push({ id: 'p' + Date.now().toString(36) + proposals.length, title: i.titulo.trim(), due: i.data, dueTime: i.hora, notes: i.observacao });
      return { mostrado: true, criada: false, observacao: 'A sugestão apareceu para o usuário com um botão. A tarefa só será criada se ele tocar para adicionar.' };
    }
  }
  throw new Error('ferramenta desconhecida');
}

export interface RunResult { messages: Msg[]; text: string; proposals: TaskProposal[]; stop: 'ok' | 'refusal' | 'max_tokens' }

/**
 * Executa um turno: envia o histórico, deixa a IA consultar as ferramentas e devolve
 * o histórico completo (para continuar a conversa) e o texto final.
 */
export async function runAssistant(opts: {
  apiKey: string;
  history: Msg[];
  question: string;
  name?: string | null;
  signal?: AbortSignal;
  onText?: (fullText: string) => void;
  onTool?: (name: string) => void;
}): Promise<RunResult> {
  const { default: AnthropicSDK } = await import('@anthropic-ai/sdk');
  const client = new AnthropicSDK({ apiKey: opts.apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const messages: Msg[] = [...opts.history, { role: 'user', content: opts.question }];
  const proposals: TaskProposal[] = [];
  const system = systemPrompt(opts.name);
  let text = '';
  let jsonRetries = 0;

  for (let turn = 0; turn < 12; turn++) {
    const before = text;
    const stream = client.beta.messages.stream(
      {
        model: AI_MODEL,
        max_tokens: 64000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        cache_control: { type: 'ephemeral' },
        system,
        tools: TOOLS,
        messages,
      },
      { signal: opts.signal },
    );
    stream.on('text', (delta) => { text += delta; opts.onText?.(text); });

    let msg: Anthropic.Beta.BetaMessage;
    try {
      msg = await stream.finalMessage();
      jsonRetries = 0;
    } catch (err) {
      // Entrada de ferramenta ilegível ou conexão caída no meio: tenta o turno de novo (até 2x).
      if (err instanceof AnthropicSDK.APIError || err instanceof AnthropicSDK.APIUserAbortError || jsonRetries++ >= 2) throw err;
      text = before;
      opts.onText?.(text);
      continue;
    }

    if (msg.stop_reason === 'refusal') return { messages, text, proposals, stop: 'refusal' };
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }

    const uses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
    messages.push({ role: 'assistant', content: msg.content });
    if (!uses.length) return { messages, text, proposals, stop: msg.stop_reason === 'max_tokens' ? 'max_tokens' : 'ok' };
    if (msg.stop_reason === 'max_tokens') {
      // Entrada de ferramenta cortada: não executa; devolve erro para a IA refazer.
      messages.push({ role: 'user', content: uses.map((u) => ({ type: 'tool_result' as const, tool_use_id: u.id, is_error: true, content: 'Entrada cortada (limite de tokens). Refaça a chamada.' })) });
      continue;
    }

    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const u of uses) {
      opts.onTool?.(u.name);
      const problem = validate(u.name, u.input);
      if (problem) { results.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: JSON.stringify({ INVALID_INPUT: problem }) }); continue; }
      try {
        const out = await runTool(u.name, u.input as Record<string, any>, proposals);
        results.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out) });
      } catch (e) {
        results.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: String((e as Error).message || e) });
      }
    }
    messages.push({ role: 'user', content: results });
    if (text && !/\n\s*$/.test(text)) { text += '\n\n'; opts.onText?.(text); }
  }
  return { messages, text: text || 'Não consegui terminar a resposta. Tente perguntar de outro jeito.', proposals, stop: 'ok' };
}

/** Converte erros do SDK em mensagens claras, sem comparar textos de erro. */
export async function describeError(e: unknown): Promise<string> {
  const { default: S } = await import('@anthropic-ai/sdk');
  if (e instanceof S.APIUserAbortError) return 'Resposta interrompida.';
  if (e instanceof S.AuthenticationError) return 'A chave da Anthropic foi recusada. Confira em Perfil › GC Assistente.';
  if (e instanceof S.PermissionDeniedError) return 'Esta chave não tem permissão para usar o modelo. Verifique sua conta na Anthropic.';
  if (e instanceof S.RateLimitError) return 'Limite de uso da API atingido. Tente de novo em alguns instantes.';
  if (e instanceof S.BadRequestError) return 'A API recusou o pedido (' + (e.message || 'requisição inválida') + ').';
  if (e instanceof S.APIConnectionError) return 'Sem conexão com a API. Verifique a internet; o modo local continua funcionando.';
  if (e instanceof S.APIError) return `Erro da API (${e.status ?? '?'}). Tente novamente.`;
  return 'Algo deu errado: ' + String((e as Error)?.message || e);
}
