/**
 * Teste de ponta a ponta no tamanho de um iPhone 13.
 * Uso: npm run build && npm run e2e   (SHOTS=dir para salvar capturas em outro lugar)
 *
 * Cobre: primeiro acesso, navegação inferior, criar tarefa/conta/lançamentos/hábito pelos
 * formulários, persistência após recarregar, confirmação antes de excluir, relatórios,
 * assistente local e o modo IA com a API da Anthropic SIMULADA (nenhuma chamada real, nada cobrado).
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// Playwright pode estar instalado no projeto ou globalmente (npm i -D playwright && npx playwright install chromium).
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(here, '../..');
const SHOTS = process.env.SHOTS || path.join(here, '.shots');
for (const f of fs.existsSync(SHOTS) ? fs.readdirSync(SHOTS) : []) if (f.endsWith('.png')) fs.rmSync(path.join(SHOTS, f));
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 4317;
const BASE = `http://localhost:${PORT}/`;

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
const stop = () => { try { server.kill('SIGTERM'); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 250));
}

const results = [];
const errors = [];
const step = async (name, fn) => {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log('  ✓', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('  ✗', name, '\n    ', e.message.split('\n')[0]); await page.screenshot({ path: path.join(SHOTS, 'FAIL-' + name.replace(/\W+/g, '_') + '.png') }).catch(() => {}); }
};
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|exercise-db|openfoodfacts|ERR_INTERNET|net::/i.test(m.text())) errors.push('console: ' + m.text()); });

const go = async (hash) => { await page.goto(BASE + '#' + hash); await page.waitForLoadState('networkidle'); };
const shot = (name) => page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false });
const dialog = (name) => page.getByRole('dialog', { name });
const noOverflow = async (where) => {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw <= cw + 1, `${where}: rolagem horizontal (${sw}px > ${cw}px)`);
};
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

console.log('GC LIFE OS · e2e (iPhone 13)');

await step('primeiro acesso', async () => {
  await go('/');
  await page.getByPlaceholder('Seu nome').fill('Teste');
  await page.getByLabel('Altura (cm)').fill('174');
  await shot('00-onboarding');
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByText('Teste', { exact: false }).first().waitFor();
  await shot('01-inicio-vazio');
});

await step('navegação inferior', async () => {
  for (const [label, hash] of [['Agenda', '/agenda'], ['Evolução', '/evolucao'], ['Financeiro', '/financeiro'], ['Perfil', '/perfil'], ['Início', '/']]) {
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: label }).click();
    await page.waitForFunction((h) => location.hash === '#' + h, hash);
    await noOverflow(label);
  }
});

await step('criar tarefa na agenda', async () => {
  await go('/agenda');
  await page.getByRole('button', { name: 'Adicionar' }).first().click();
  await dialog('Adicionar').getByRole('button', { name: 'Tarefa' }).click();
  await page.getByPlaceholder('O que precisa ser feito?').fill('Renovar documento da moto');
  await dialog('Nova tarefa').getByRole('button', { name: 'Salvar' }).click();
  await page.getByText('Renovar documento da moto').first().waitFor();
  await shot('02-agenda');
});

await step('conta, receita e despesa', async () => {
  await go('/financeiro');
  await page.getByRole('tab', { name: 'Contas' }).click();
  await page.getByRole('button', { name: 'Adicionar conta', exact: true }).first().click();
  await dialog('Nova conta').getByLabel('Nome').fill('Banco Teste');
  await dialog('Nova conta').getByRole('button', { name: 'Salvar' }).click();
  await page.getByText('Banco Teste').first().waitFor();

  const addTx = async (kind, amount, desc) => {
    await page.getByRole('button', { name: 'Novo lançamento' }).first().click();
    const d = dialog('Novo lançamento');
    await d.getByRole('button', { name: kind, exact: true }).click();
    await d.getByLabel('Valor').fill(amount);
    await d.getByLabel('Descrição').fill(desc);
    await d.getByLabel(kind === 'Receita' ? 'Recebido em' : 'Pago com').selectOption({ label: 'Banco Teste' });
    await d.getByRole('button', { name: 'Salvar' }).click();
    await d.waitFor({ state: 'detached' });
  };
  await addTx('Receita', '3000', 'Salário');
  await addTx('Despesa', '450', 'Mercado');
  await page.getByRole('tab', { name: 'Resumo' }).click();
  await page.getByText('2.550,00').first().waitFor({ timeout: 5000 });
  await shot('03-financeiro');
});

await step('formulário recusa valor vazio', async () => {
  await page.getByRole('button', { name: 'Novo lançamento' }).first().click();
  const d = dialog('Novo lançamento');
  await d.getByRole('button', { name: 'Salvar' }).click();
  await d.getByText('Informe um valor maior que zero.').waitFor();
  await d.getByRole('button', { name: 'Fechar' }).click();
});

await step('hábito: criar e marcar', async () => {
  await go('/habitos');
  await page.getByRole('button', { name: 'Novo hábito' }).click();
  await dialog('Novo hábito').getByLabel('Hábito', { exact: true }).fill('Ler 10 páginas');
  await dialog('Novo hábito').getByRole('button', { name: 'Salvar' }).click();
  const box = page.getByRole('checkbox', { name: 'Marcar Ler 10 páginas' }).first();
  await box.click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Marcar Ler 10 páginas"]')?.getAttribute('aria-checked') === 'true');
  await shot('04-habitos');
});

await step('dados persistem após recarregar', async () => {
  await page.reload();
  await go('/agenda');
  await page.getByText('Renovar documento da moto').first().waitFor();
  await go('/habitos');
  expect(await page.getByRole('checkbox', { name: 'Marcar Ler 10 páginas' }).first().getAttribute('aria-checked') === 'true', 'hábito desmarcado após recarregar');
  await go('/');
  await page.getByText('2.550,00').first().waitFor();
  await shot('05-inicio-com-dados');
});

await step('excluir pede confirmação', async () => {
  await go('/agenda');
  await page.getByText('Renovar documento da moto').first().click();
  await dialog('Editar tarefa').getByRole('button', { name: 'Excluir' }).click();
  const confirm = page.getByRole('dialog').filter({ hasText: 'Cancelar' }).last();
  await confirm.getByRole('button', { name: 'Cancelar' }).click();
  await page.keyboard.press('Escape');
  await page.getByText('Renovar documento da moto').first().waitFor();
});

await step('relatório semanal com dados reais', async () => {
  await go('/relatorios');
  await page.getByRole('button', { name: 'Semana' }).click().catch(() => page.getByText('Semana', { exact: true }).click());
  await page.getByText('450', { exact: false }).first().waitFor();
  await noOverflow('relatórios');
  await shot('06-relatorio');
});

await step('assistente local', async () => {
  await go('/assistente');
  await page.getByRole('button', { name: 'Quanto posso gastar este mês?' }).click();
  await page.locator('.msg.ai').getByText('2.550,00').first().waitFor();
  await page.getByLabel('Pergunta').fill('o que tenho hoje?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await page.locator('.msg.ai').nth(1).getByText(/Renovar documento da moto|Nada marcado/).waitFor();
  await shot('07-assistente-local');
});

// ---------- Modo IA com a API simulada ----------
const sse = (events) => events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
const msgStart = { type: 'message_start', message: { id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } };
const textBlock = (i, text) => [{ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text } }, { type: 'content_block_stop', index: i }];
const toolBlock = (i, id, name, input) => [{ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id, name, input: {} } }, { type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } }, { type: 'content_block_stop', index: i }];
const end = (reason) => [{ type: 'message_delta', delta: { stop_reason: reason, stop_sequence: null }, usage: { output_tokens: 20 } }, { type: 'message_stop' }];

await step('assistente IA (API simulada): ferramentas, só leitura e proposta confirmada', async () => {
  const calls = [];
  await page.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = req.postDataJSON();
    calls.push({ headers: await req.allHeaders(), body });
    const events = calls.length === 1
      ? [msgStart, ...textBlock(0, 'Vou consultar seus lançamentos.'), ...toolBlock(1, 'toolu_1', 'financas', {}), ...toolBlock(2, 'toolu_2', 'propor_tarefa', { titulo: 'Revisar gastos de mercado', data: today }), ...end('tool_use')]
      : [msgStart, ...textBlock(0, 'Neste mês você gastou **R$ 450,00** com Mercado.'), ...end('end_turn')];
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse(events) });
  });
  await page.evaluate(() => { localStorage.setItem('gc.anthropicKey', 'sk-ant-teste-falso'); localStorage.setItem('gc.assistantMode', 'ia'); });
  await go('/assistente');
  await page.reload();
  await page.getByText('Modo IA:', { exact: false }).first().waitFor({ timeout: 8000 });
  await page.getByRole('button', { name: 'Nova conversa' }).click();
  await page.getByLabel('Pergunta').fill('Quanto gastei com mercado?');
  await page.getByRole('button', { name: 'Enviar' }).click();
  await page.locator('.msg.ai').getByText('R$ 450,00').waitFor({ timeout: 15000 });

  expect(calls.length === 2, `esperava 2 chamadas à API, houve ${calls.length}`);
  const [a, b] = calls;
  expect(a.body.model === 'claude-opus-5-5', 'modelo: ' + a.body.model);
  expect(a.body.fallbacks === 'default', 'fallbacks ausente');
  expect(String(a.headers['anthropic-beta']).includes('server-side-fallback-2026-07-01'), 'beta de fallback ausente');
  expect(a.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'cabeçalho de acesso pelo navegador ausente');
  // O SDK 1.x envia a chave como Authorization: Bearer (versões antigas usavam x-api-key).
  expect(a.headers['x-api-key'] === 'sk-ant-teste-falso' || a.headers.authorization === 'Bearer sk-ant-teste-falso', 'chave não enviada');
  const names = a.body.tools.map((t) => t.name);
  expect(!names.some((n) => /criar|apagar|excluir|pagar|editar|alterar/.test(n)), 'ferramenta de escrita exposta: ' + names.join(','));
  const results = b.body.messages.at(-1).content;
  const fin = JSON.parse(results.find((r) => r.tool_use_id === 'toolu_1').content);
  expect(fin.gasto === 450 && fin.recebido === 3000, 'resultado de finanças incorreto: ' + JSON.stringify({ g: fin.gasto, r: fin.recebido }));
  expect(!JSON.stringify(b.body).includes('journal'), 'diário vazou para a API');

  // A proposta só vira tarefa depois do toque + confirmação
  await page.getByText('Revisar gastos de mercado').waitFor();
  await page.getByRole('button', { name: 'Adicionar', exact: true }).last().click();
  await page.getByRole('dialog', { name: 'Adicionar à agenda?' }).getByRole('button', { name: 'Adicionar' }).click();
  await page.getByText('Adicionada', { exact: true }).first().waitFor();
  await shot('08-assistente-ia');
  await go('/agenda');
  await page.getByText('Revisar gastos de mercado').first().waitFor();
  await page.unroute('https://api.anthropic.com/**');
});

await step('assistente IA: chave recusada mostra mensagem clara', async () => {
  await page.route('https://api.anthropic.com/**', (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } })
    : route.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) }));
  await go('/assistente');
  await page.getByRole('button', { name: 'Nova conversa' }).click();
  await page.getByLabel('Pergunta').fill('oi');
  await page.getByRole('button', { name: 'Enviar' }).click();
  const errBefore = errors.length;
  await page.getByText('A chave da Anthropic foi recusada', { exact: false }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(200);
  // O navegador registra o 401 simulado no console; é o esperado neste passo.
  for (let i = errors.length - 1; i >= errBefore; i--) if (/status of 401/.test(errors[i])) errors.splice(i, 1);
  await page.unroute('https://api.anthropic.com/**');
  await page.evaluate(() => { localStorage.removeItem('gc.anthropicKey'); localStorage.setItem('gc.assistantMode', 'local'); });
});

// ---------- Backup de teste (dados fictícios) importado pela própria tela de Perfil ----------
// Serve para conferir as telas cheias: textos longos, listas e gráficos com dados.
const shift = (n) => { const d = new Date(today + 'T12:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const fx = (c, i, data) => ({ id: `fx-${c}-${i}`, createdAt: Date.now() - i * 1000, updatedAt: Date.now() - i * 1000, deleted: 0, ...data });
const month = today.slice(0, 7);
const fixture = {
  app: 'GC LIFE OS', version: 1, exportedAt: new Date().toISOString(),
  collections: {
    tasks: [
      fx('tasks', 1, { title: 'Enviar orçamento com descrição bem longa para testar quebra de linha no iPhone', due: today, dueTime: '09:00', priority: 1, category: 'Trabalho' }),
      fx('tasks', 2, { title: 'Pagar conta de luz', due: shift(2), priority: 2, category: 'Finanças' }),
      fx('tasks', 3, { title: 'Ler capítulo 3', due: shift(-1), priority: 3, category: 'Estudos', done: true, doneAt: Date.now() }),
    ],
    events: [fx('events', 1, { title: 'Culto de domingo', date: shift(1), start: '19:00', end: '21:00', category: 'Igreja', location: 'Igreja local' })],
    routine: [
      fx('routine', 1, { title: 'Trabalho', weekdays: [1, 2, 3, 4, 5], start: '07:30', end: '12:00', category: 'Trabalho' }),
      fx('routine', 2, { title: 'Almoço', weekdays: [1, 2, 3, 4, 5], start: '12:00', end: '13:00', category: 'Pessoal' }),
      fx('routine', 3, { title: 'Trabalho', weekdays: [1, 2, 3, 4, 5], start: '13:00', end: '17:30', category: 'Trabalho' }),
    ],
    goals: [
      fx('goals', 1, { title: 'Reserva de emergência', area: 'financeiro', horizon: 'medio', kind: 'numeric', target: 10000, current: 2500, unit: 'R$', status: 'ativo', targetDate: shift(300) }),
      fx('goals', 2, { title: 'Concluir o ensino médio', area: 'educacao', horizon: 'curto', kind: 'checklist', status: 'ativo', milestones: [{ id: 'm1', title: 'Matrícula', done: true }, { id: 'm2', title: 'Provas', done: false }] }),
    ],
    habits: [
      fx('habits', 1, { name: 'Beber água', area: 'saude', days: [], target: 8, unit: 'copos', order: 1, startDate: shift(-20) }),
      fx('habits', 2, { name: 'Orar ao acordar', area: 'espiritual', days: [], order: 2, startDate: shift(-20) }),
    ],
    habitLogs: Array.from({ length: 10 }, (_, i) => fx('habitLogs', i, { habitId: 'fx-habits-2', date: shift(-i), count: 1 })),
    accounts: [fx('accounts', 1, { name: 'Conta corrente de teste', type: 'corrente', initialBalance: 1200, initialDate: shift(-40) })],
    cards: [fx('cards', 1, { name: 'Cartão de teste', limit: 2000, closingDay: 5, dueDay: 12, payFromAccountId: 'fx-accounts-1' })],
    transactions: [
      fx('transactions', 1, { type: 'receita', amount: 2100, date: month + '-05', description: 'Salário (teste)', category: 'Salário', accountId: 'fx-accounts-1', paid: true }),
      fx('transactions', 2, { type: 'despesa', amount: 320.5, date: month + '-06', description: 'Supermercado', category: 'Alimentação', accountId: 'fx-accounts-1', paid: true }),
      fx('transactions', 3, { type: 'despesa', amount: 89.9, date: month + '-07', description: 'Gasolina', category: 'Combustível', cardId: 'fx-cards-1', invoiceMonth: month, paid: true }),
    ],
    bills: [fx('bills', 1, { name: 'Parcela do terreno (teste)', amount: 500, dueDay: 10, category: 'Parcelamentos', startMonth: month, totalInstallments: 100, active: true })],
    assets: [fx('assets', 1, { name: 'Moto (teste)', type: 'veiculo', estimatedValue: 8000, lastConfirmed: shift(-10) })],
    projects: [fx('projects', 1, { name: 'Projeto de teste', status: 'ativo', objective: 'Validar telas', stages: [{ id: 's1', title: 'Etapa 1', done: true }, { id: 's2', title: 'Etapa 2', done: false }] })],
    projectEntries: [fx('projectEntries', 1, { projectId: 'fx-projects-1', type: 'investimento', amount: 150, date: today, description: 'Material' })],
    weights: [fx('weights', 1, { date: shift(-14), kg: 73.2 }), fx('weights', 2, { date: today, kg: 72.4 })],
    cardio: [fx('cardio', 1, { date: shift(-2), kind: 'corrida', km: 5, minutes: 31 })],
    sleep: Array.from({ length: 5 }, (_, i) => fx('sleep', i, { date: shift(-i), bed: '23:10', wake: '06:20', quality: 3 + (i % 3) })),
    journal: [fx('journal', 1, { date: today, category: 'gratidao', title: 'Teste', body: 'Registro fictício usado só no teste.' })],
  },
};

await step('importar backup (dados fictícios) pela tela de Perfil', async () => {
  await go('/perfil');
  const chooser = page.waitForEvent('filechooser');
  await page.getByText('Importar backup', { exact: true }).click();
  await (await chooser).setFiles({ name: 'backup-teste.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)) });
  await page.getByRole('dialog', { name: 'Importar backup?' }).getByRole('button', { name: 'Importar' }).click();
  await go('/financeiro');
  await page.getByText('Supermercado', { exact: false }).first().waitFor({ timeout: 8000 }).catch(async () => {
    await page.getByRole('tab', { name: 'Lançamentos' }).click();
    await page.getByText('Supermercado').first().waitFor();
  });
});

// ---------- Todas as telas: sem erros, sem rolagem lateral; capturas claro/escuro ----------
const ROUTES = ['/', '/agenda', '/rotina', '/evolucao', '/habitos', '/metas', '/financeiro', '/patrimonio', '/saude', '/treinos', '/estudos', '/sono', '/relacionamento', '/espiritual', '/projetos', '/diario', '/assistente', '/relatorios', '/perfil', '/ferramentas', '/busca', '/lixeira'];
await step('todas as telas abrem no claro e no escuro', async () => {
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const r of ROUTES) {
      const before = errors.length;
      await go(r);
      await page.locator('main h1').first().waitFor({ timeout: 8000 });
      const text = (await page.locator('main').innerText()).trim();
      expect(text.length > 30, `${r}: tela vazia`);
      await page.waitForTimeout(150);
      await noOverflow(`${r} (${scheme})`);
      await shot(`screen-${scheme}-${r === '/' ? 'inicio' : r.slice(1)}`);
      expect(errors.length === before, `${r}: ${errors.slice(before).join(' | ')}`);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
});

await step('sem erros no console', async () => { expect(!errors.length, errors.join('\n')); });

await browser.close();
stop();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passaram · capturas em ${SHOTS}`);
process.exit(failed.length ? 1 : 0);
