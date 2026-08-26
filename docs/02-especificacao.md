# Especificação — Gestão Jurídica Local

Estado: aprovada pelo comando do usuário para iniciar a etapa 2 em 09/08/2026.

## Assumptions

1. O primeiro release é um aplicativo desktop Windows x64, não um SaaS ou aplicativo móvel.
2. Uma instalação abre o banco local em apenas um computador por vez.
3. O checkpoint C0 usa dados demonstrativos fictícios sem login; autenticação local é obrigatória no C1 antes de dados reais.
4. A identidade é Gestão Jurídica Local; nenhuma marca, texto, imagem ou código da ADVBOX será copiado.
5. A versão de portfólio não possui integrações externas nem comunicação de rede.
6. A etapa 2 começa pelo checkpoint C0 e continua por fatias verticais verificáveis.

## Objective

Construir um sistema local-first para um escritório jurídico brasileiro administrar contatos, CRM, processos, tarefas, agenda, financeiro e indicadores, com fluxos persistentes e zero falha crítica.

O primeiro checkpoint deve produzir um aplicativo executável e empacotável, com shell visual real, persistência SQLite, ponte IPC segura e teste automatizado.

## Tech Stack

- Electron 43.3.0 e electron-vite 5.0.0.
- React 19.2.8, Vite 7.3.6 e TypeScript 6.0.3.
- SQLite via better-sqlite3 13.0.3 e migrações versionadas.
- Zod 4.4.3 nos contratos e entradas IPC.
- Vitest 4.1.10 e React Testing Library para testes rápidos.
- Playwright/Electron para jornadas e screenshots.
- electron-builder 26.15.3 para NSIS e pacote portátil.
- CSS nativo com tokens semânticos; lucide-react para ícones originais de biblioteca.

As versões ficam fixadas no lockfile. electron-vite 5 é mantido com Vite 7 porque sua faixa pública atual ainda não inclui Vite 8.

## Commands

- Instalar: pnpm install --frozen-lockfile
- Desenvolvimento: pnpm dev
- Teste focado: pnpm test -- --run src/caminho/do/teste
- Testes: pnpm test
- Cobertura: pnpm test:coverage
- Typecheck: pnpm typecheck
- Lint: pnpm lint
- Build: pnpm build
- Verificar dependência nativa no Electron: pnpm verify:native
- Pacote de diretório: pnpm package:dir
- Instalador Windows: pnpm package:win

## Project Structure

- src/main — ciclo do Electron, segurança, banco, migrações e handlers IPC.
- src/preload — ponte mínima exposta ao renderer.
- src/renderer — aplicação React, rotas, telas, componentes e estilos.
- src/shared — contratos, tipos e validações usados nas fronteiras.
- tests — testes E2E, visuais e de release.
- resources — ícones e seed estritamente originais/fictícios.
- docs — pesquisa, arquitetura, decisões e operação.

A primeira fatia usa essa estrutura simples. Pacotes separados só serão extraídos quando houver três consumidores reais.

## Code Style

- TypeScript strict, imports explícitos e exports nomeados.
- Componentes funcionais pequenos, sem classes React.
- Entradas desconhecidas são validadas antes de entrar no domínio.
- Dinheiro usa centavos inteiros; datas civis usam AAAA-MM-DD.
- Testes ficam próximos ao comportamento quando forem unitários.

Exemplo de estilo:

~~~ts
export function normalizeTitle(value: unknown): string {
  const title = z.string().trim().min(1).max(160).parse(value)
  return title
}
~~~

## Testing Strategy

- RED: cada nova regra começa com um teste que falha pelo motivo esperado.
- GREEN: implementar somente o necessário para passar.
- REFACTOR: simplificar mantendo a suíte verde.
- Unidade: validações, datas, dinheiro, permissões, Taskscore e workflows.
- Integração: SQLite temporário, migrações, repositórios e backup.
- Componente: formulários, filtros, tabelas, estados e acessibilidade.
- E2E: jornadas críticas no Electron real.
- Runtime: console limpo, screenshot, árvore de acessibilidade e foco por teclado.
- Cobertura final mínima de 80% em domínio/aplicação e 100% das invariantes críticas.

## Boundaries

### Always

- Ler os arquivos relacionados antes de editar.
- Validar IPC e autorização no processo principal.
- Usar dados fictícios durante desenvolvimento.
- Rodar teste, typecheck, lint e build após mudanças correspondentes.
- Manter o aplicativo compilável a cada fatia.
- Atualizar spec, plano e backlog quando uma decisão mudar.

### Ask first

- Introduzir servidor de rede, nuvem ou colaboração simultânea.
- Adicionar comunicação de rede ou serviços externos.
- Alterar a meta de paridade, P0/P1/P2 ou plataforma inicial.
- Distribuir publicamente ou assinar o instalador com certificado do usuário.

### Never

- Copiar código, marca, textos extensos, imagens ou endpoints privados de terceiros.
- Armazenar segredo no renderer, repositório ou log.
- Abrir SQLite em pasta de rede/OneDrive ou por duas instâncias.
- Fazer scraping de tribunais ou alegar captura oficial sem provedor autorizado.
- Ocultar falha de criptografia, backup, prazo ou cálculo crítico.

## Success Criteria — Checkpoint C0

- pnpm install, test, typecheck, lint e build passam.
- Janela Electron abre com nodeIntegration desligado, contextIsolation e sandbox ligados.
- Renderer recebe somente a ponte explicitamente exposta pelo preload.
- SQLite cria, migra, grava e lê dados demonstrativos.
- A interface funciona em temas claro e escuro e em 1280×720.
- Um instalador NSIS ou pacote de diretório abre em Windows limpo.
- A decisão sobre criptografia integral do banco é documentada com evidência.

## Success Criteria — Release funcional

- Jornada contato → processo → tarefa → conclusão → financeiro → exportação passa.
- Dashboard, CRM, contatos, processos, agenda e financeiro possuem estados reais e persistentes.
- Backup restaurado em perfil limpo preserva banco e arquivos.
- Zero erro crítico e zero erro/warning no console de produção.

## Open Questions não bloqueantes

- Nome Gestão Jurídica Local poderá ser trocado antes do release sem mudar o domínio.
- Sincronização em rede exigirá uma especificação futura com backend próprio.
- Recursos de rede exigirão uma especificação separada.
