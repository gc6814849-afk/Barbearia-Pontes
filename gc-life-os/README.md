# GC LIFE OS

Sistema pessoal de organização e evolução: agenda, rotina, hábitos, objetivos, finanças,
patrimônio, saúde e nutrição, treinos, estudos, sono, relacionamento, vida espiritual,
projetos, diário, relatórios e um assistente que responde a partir dos seus registros.

Feito para o iPhone primeiro (funciona como app instalado pela tela de início), e também
no computador e no tablet.

## Como os dados ficam guardados

- **No aparelho, primeiro.** Tudo é gravado no IndexedDB do navegador e funciona sem internet.
- **Na nuvem, se você quiser.** Com o Supabase configurado, cada registro sincroniza entre
  aparelhos. Cada usuário só enxerga as próprias linhas (RLS).
- **Nada pessoal no código.** Este repositório não contém nenhum dado seu. Os seus dados
  entram pelo próprio app (cadastros ou *Perfil › Importar backup*).
- **Nada é apagado sem confirmação.** Exclusões vão para a Lixeira e podem ser desfeitas.
- **Backup:** *Perfil › Fazer backup (JSON)* exporta tudo; *Importar backup* mescla
  (registros mais novos vencem, nada é apagado).

## Rodar no computador

```bash
npm install
npm run dev        # http://localhost:5173
```

## Publicar (deploy)

O app é estático. `npm run build` gera a pasta `dist/`, que pode ir para qualquer
hospedagem estática com HTTPS (Vercel, Netlify, Cloudflare Pages…). Como as rotas usam `#`,
não é preciso configurar reescritas.

Se for usar sincronização, defina `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` na
hospedagem (veja `.env.example`) ou preencha em *Perfil › Conta e sincronização*.

> Recomendação: mantenha o app num repositório **privado** e publique numa URL só sua.

## Instalar no iPhone

1. Abra o endereço publicado no **Safari**.
2. Toque em **Compartilhar › Adicionar à Tela de Início**.
3. Abra pelo ícone: o app ocupa a tela inteira e funciona offline.

## Sincronização (Supabase)

1. Aplique a migração `supabase/migrations/0001_gc_records.sql` no seu projeto. Ela cria
   **uma** tabela (`gc_records`) com RLS e não altera nenhuma tabela existente.
2. Em *Authentication › Providers*, deixe o login por e-mail ativo.
3. No app: *Perfil › Conta e sincronização* → informe a URL e a chave **anon/publishable**
   (nunca a `service_role`) → crie a conta ou entre.

Conflitos: vale a alteração mais recente de cada registro. Arquivos anexados ficam só no
aparelho.

## GC Assistente

- **Modo local (padrão):** respostas calculadas no aparelho a partir dos seus registros.
  Nada sai do aparelho.
- **Modo IA (opcional):** usa o Claude (modelo Claude Opus 5.5, com troca automática de
  modelo no servidor caso uma resposta seja recusada). Precisa de uma **chave da API da
  Anthropic**, criada em *platform.claude.com › API keys*. A cobrança é por uso, separada
  da assinatura do app Claude. Defina um limite de gastos no Console.
  - A chave fica salva só neste aparelho (armazenamento do navegador). Quem tiver acesso
    ao aparelho desbloqueado pode lê-la. Ative o *Bloqueio com PIN* e remova a chave se emprestar o
    aparelho.
  - A IA **só lê**. Ela consulta resumos (agenda, finanças, hábitos…) por ferramentas de
    leitura. Não altera, não paga e não apaga nada. Quando sugere uma tarefa, você
    confirma antes de ela entrar na agenda.
  - O **Diário nunca é enviado**.

## Lembretes e notificações

- Com o app aberto, os lembretes (compromissos, hábitos, contas a vencer e datas do casal) aparecem na tela e,
  se você permitir, como notificação do sistema.
- **Notificações com o app fechado** no iPhone (iOS 16.4+, app instalado na tela de
  início) exigem um servidor de *push* (Web Push com chaves VAPID e uma função agendada,
  por exemplo no Supabase). Isso não está incluído; a estrutura de lembretes já está
  pronta para ser ligada a ele.

## Integrações que dependem de conta ou chave

| Integração | O que é preciso |
| --- | --- |
| Sincronização | Projeto no Supabase (URL + chave anon) |
| GC Assistente (IA) | Chave da API da Anthropic (cobrança por uso) |
| Push com app fechado | Servidor de Web Push (chaves VAPID + função agendada) |
| Strava | App registrado no Strava (Client ID/Secret) e um servidor para o login OAuth |
| Apple Saúde | Não há API para web: importe exportações (GPX das corridas já é aceito) |

## Testes

```bash
npm test                      # cálculos: finanças, nutrição, hábitos, índice, SRS, treinos…
npm run build && npm run e2e  # app completo num iPhone simulado (Playwright)
```

O teste de ponta a ponta usa o Playwright com Chromium. Numa máquina sem eles:
`npm i -D playwright && npx playwright install chromium`. Ele percorre os fluxos principais
(cadastros, validação, persistência, confirmação de exclusão, relatórios, assistente local
e IA com API simulada), abre todas as telas no tema claro e no escuro e salva capturas em
`tests/e2e/.shots/`.

## Estrutura

- `src/db` — banco local (Dexie), sincronização, backup. Para criar um módulo novo basta
  adicionar uma coleção em `COLLECTIONS`: sincronização, backup, lixeira e busca passam a
  cobri-la.
- `src/calc` — regras de cálculo puras e testadas.
- `src/pages` — telas. `src/ui` — componentes e gráficos.
- `public/data/taco.json` — Tabela Brasileira de Composição de Alimentos (TACO, 4ª ed.,
  NEPA/UNICAMP), gerada por `scripts/build-taco.mjs`.
