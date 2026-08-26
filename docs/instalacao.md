# Instalação e execução — Gestão Jurídica Local 0.4.0

## Requisitos

- Windows 10 ou 11, 64 bits.
- Uso por uma pessoa/computador por vez.
- Para esta versão, somente dados fictícios de demonstração.

## Opções de execução

- **Atalho simples:** dê dois cliques em `abrir-aplicativo.bat` na raiz do projeto.
- **Instalador:** execute `Gestao-Juridica-Local-Setup-0.4.0-x64.exe`, escolha a pasta e conclua o assistente.
- **Portátil:** execute `exe\gestao-juridica-local.exe`; ele inclui o runtime necessário e não exige instalação, Node.js ou pnpm.
- **Desenvolvimento:** na pasta do projeto, execute `pnpm install --frozen-lockfile` e depois `pnpm dev`.

O aplicativo inicializa uma base de demonstração automaticamente. Nesta versão, os fluxos locais de contato, processo, atividade recorrente, histórico, agenda, CRM e financeiro funcionam e persistem no SQLite; ainda não há login.

Em **Atividades**, o usuário de demonstração pode criar, editar, excluir e concluir tarefas. Uma tarefa diária, semanal ou mensal cria uma ocorrência futura separada quando é concluída; as ocorrências concluídas e os eventos de auditoria permanecem somente para leitura.

Contatos e relatórios financeiros podem ser exportados pelo diálogo nativo **Salvar como**. Processos podem ser importados em CSV com as colunas `Cliente;Assunto;Área;Fase;Responsável;Número CNJ;Próximo prazo`.

## Dados locais

O banco é criado no diretório `userData` atribuído pelo Electron à aplicação (normalmente dentro de `%APPDATA%\gestao-juridica-local`). A desinstalação foi configurada para **não apagar os dados locais**.

O executável portátil também usa esse diretório. Copiar somente `gestao-juridica-local.exe` para outro computador inicia outro banco local; para transportar os dados, use **Salvar dados** no computador antigo e **Anexar programa antigo** no novo.

## Backup, atualização e reset

Em **Configurações → Dados do programa**:

- **Salvar dados** cria um backup SQLite íntegro com extensão `.jurislocal` na pasta escolhida.
- **Anexar programa antigo** abre um arquivo `.jurislocal`, `.sqlite3` ou `.db` criado pelo aplicativo, valida e migra uma cópia antes de substituir a base atual.
- **Resetar tudo** exige digitar `RESETAR` e apaga registros e histórico. O usuário fictício de demonstração é recriado para permitir novos cadastros.

Esta versão não possui integrações externas; dados e backups permanecem sob controle local do usuário.

Esta versão não criptografa integralmente o arquivo SQLite. Consulte `docs/decisions/database-encryption.md` antes de inserir qualquer dado real.

## Aviso do Windows

Os artefatos de demonstração não possuem assinatura de código. O Windows pode exibir um aviso do SmartScreen. Para distribuição a terceiros, assine o aplicativo com certificado confiável e repita o smoke test em uma instalação limpa.

## Verificação do projeto

~~~powershell
pnpm verify:native
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm lint
pnpm build
~~~

Se a janela mostrar “Banco local indisponível”, preserve o diretório de dados, não reinstale por cima e registre o erro antes de tentar recuperação.
