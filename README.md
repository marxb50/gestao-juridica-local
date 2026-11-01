![gestao-juridica-local Preview](docs/preview.png)

# Gestão Jurídica Local

[![CI](https://github.com/marxb50/gestao-juridica-local/actions/workflows/ci.yml/badge.svg)](https://github.com/marxb50/gestao-juridica-local/actions/workflows/ci.yml)
[![Electron](https://img.shields.io/badge/Electron-43-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/tests-79%20passing-16803A)](#qualidade-verificada)

Aplicativo desktop **local-first para gestão jurídica no Windows**, construído como um produto completo de portfólio. O projeto reúne CRM, processos, agenda, tarefas recorrentes, financeiro, busca global, auditoria e backup em uma experiência original para escritórios de advocacia.

> **English:** Local-first Windows legal operations app built with Electron, React, TypeScript and SQLite. It combines CRM, matter tracking, calendar, recurring tasks, finance, global search, audit history and secure local backups in one tested desktop product.

## Destaques do produto

- painel diário com métricas e conclusão persistente de tarefas;
- atividades recorrentes diárias, semanais e mensais sem duplicação após reinício;
- CRM em colunas com movimentação persistente de oportunidades;
- gestão de processos, contatos, compromissos e lançamentos financeiros;
- pesquisa global por contato, processo e tarefa com `Ctrl+K`;
- importação de processos e exportação segura para CSV;
- temas claro e escuro, layout responsivo e navegação por teclado;
- backup, restauração e reset local com confirmação forte;
- histórico crítico append-only para rastreabilidade.

Todos os nomes, processos, valores e contatos incluídos são **fictícios**.

## Arquitetura

```text
React renderer (sem acesso ao Node)
              ↓ IPC tipado e validado com Zod
Electron preload com superfície mínima
              ↓ autorização no processo main
Serviços de domínio + SQLite local
              ↓
WAL + foreign keys + FTS5 + migrações + auditoria
```

### Decisões de engenharia

- `nodeIntegration: false`, `contextIsolation: true` e sandbox habilitado;
- SQLite acessível somente pelo processo principal;
- entrada e permissão validadas no main — ocultar a interface não é autorização;
- navegação externa, popups e permissões remotas bloqueados por padrão;
- datas civis em `AAAA-MM-DD`, timestamps em UTC e dinheiro em centavos;
- regras de recorrência, persistência e exportação cobertas por testes;
- dados locais, builds, logs e variáveis de ambiente excluídos do repositório.

## Stack

| Camada | Tecnologias |
| --- | --- |
| Desktop | Electron 43, electron-vite |
| Interface | React 19, TypeScript strict, CSS semântico, Lucide |
| Dados | SQLite, better-sqlite3, FTS5 |
| Contratos | Zod, preload e IPC tipado |
| Qualidade | Vitest, Testing Library, Playwright/Electron, ESLint |
| Distribuição | electron-builder, instalador NSIS e executável portátil |

## Qualidade verificada

O checkpoint atual passa por:

- **64 testes** unitários, de componentes e integração;
- **15 testes de ponta a ponta** executando o aplicativo Electron real;
- typecheck completo em modo strict;
- lint sem warnings;
- build de produção;
- verificação nativa de Electron, SQLite, FTS5 e foreign keys.

```powershell
pnpm verify:native
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm lint
pnpm build
```

## Executar localmente

Requisitos: Node.js 22.12+ e pnpm 11+.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

## Gerar o aplicativo Windows

```powershell
pnpm package:dir
pnpm package:win
pnpm package:exe
```

`pnpm package:exe` gera uma versão portátil de 64 bits para Windows 10 ou 11, com runtime incluído. Consulte [docs/instalacao.md](docs/instalacao.md) para instruções e limitações.

## Segurança e limites

Esta versão é uma demonstração técnica e deve usar somente dados fictícios. O banco ainda **não possui criptografia integral**, e o executável de demonstração não é assinado digitalmente. Os gates para uso de produção estão documentados em [docs/decisions/database-encryption.md](docs/decisions/database-encryption.md).

Nenhuma integração externa está incluída nesta versão. A demonstração não envia dados para terceiros e não contém chaves ou tokens.

## Autor

Desenvolvido por [Marx Bruno](https://github.com/marxb50) como projeto de portfólio em engenharia de software, automação, QA e aplicações desktop local-first.
