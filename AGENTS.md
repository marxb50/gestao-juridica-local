# Gestão Jurídica Local — regras do projeto

## Contexto

Aplicativo jurídico Windows local-first. A especificação vigente está em `docs/02-especificacao.md`.

## Stack

- Electron, electron-vite, React e TypeScript strict.
- SQLite somente no processo main.
- Zod em todo contrato IPC.
- Vitest/Testing Library e Playwright/Electron.
- CSS com tokens semânticos; temas claro e escuro.

## Comandos

- pnpm dev
- pnpm test
- pnpm typecheck
- pnpm lint
- pnpm build
- pnpm package:dir
- pnpm package:win

## Convenções

- Exports nomeados e componentes funcionais.
- Nenhum componente deve concentrar domínio e apresentação.
- Preferir HTML semântico e controles nativos.
- Todo botão apenas com ícone recebe aria-label.
- Datas civis em AAAA-MM-DD; timestamps UTC; dinheiro em centavos.
- Toda entidade inclui officeId e histórico crítico é append-only.
- Não criar abstração antes de haver uso concreto repetido.

## Segurança

- nodeIntegration false, contextIsolation true e sandbox true.
- Renderer nunca acessa Node, SQLite, filesystem ou segredos diretamente.
- Main valida entrada e permissão; esconder UI não é autorização.
- Bloquear navegação, popups e permissões remotas por padrão.
- Nunca colocar dados reais, chaves ou tokens no repositório.

## Método

- Uma fatia vertical por vez.
- TDD para toda lógica nova: teste falha, implementação mínima, refatoração.
- Depois de cada fatia: teste, typecheck, lint, build e verificação em runtime quando houver UI.
- Atualizar a documentação pública somente após evidência.

## Limites

- Identidade e código próprios; não copiar ativos da ADVBOX.
- Não adicionar integrações externas, chaves ou tokens.
- Não usar SQLite em rede, OneDrive ou duas instâncias.
- Não reduzir testes ou contornar gates para empacotar.
