# Decisão de arquitetura — criptografia do banco local

Data: 09/08/2026
Estado: aceita para o checkpoint C0; revisar antes de usar dados reais

## Decisão

O checkpoint C0 usa SQLite por meio de `better-sqlite3` **sem criptografia integral do arquivo do banco**. O produto não deve afirmar que o arquivo `gestao-juridica.sqlite3` está criptografado e, nesta versão, deve ser usado somente com dados demonstrativos fictícios.

## Evidência técnica

- O conjunto Electron 43.3.0 + `better-sqlite3` 13.0.3 foi provado no ABI real do Electron, em Windows x64, com leitura/escrita, chaves estrangeiras e FTS5.
- O pacote `@journeyapps/sqlcipher` exige compilação nativa e não oferece um caminho Windows suportado para este ambiente sem MSVC/Windows SDK.
- `better-sqlite3-multiple-ciphers` 13.0.3 passou a oferecer binário Windows x64 compatível com Electron recente, mas é uma alternativa baseada em SQLite3MultipleCiphers, não o SQLCipher oficial. A versão encontrada é muito recente para entrar no núcleo de dados jurídicos sem teste de migração, recuperação e pacote instalado em máquina limpa.

## Consequências

- O arquivo local herda a proteção da conta do Windows e, quando disponível, da criptografia de disco do equipamento; isso não substitui criptografia do banco.
- Quem obtiver acesso ao perfil Windows e ao arquivo do banco poderá lê-lo com ferramentas SQLite.
- Backups portáteis e anexos reais não devem ser usados em produção sem criptografia autenticada e fluxo de recuperação testado.
- O instalador não apaga o diretório de dados ao desinstalar, para reduzir risco de perda acidental.

## Gate para dados reais

Antes de promover a versão para produção, executar uma das opções abaixo e registrar a evidência:

1. adotar um driver criptografado mantido e empacotável, com migração transacional, rotação de chave, recuperação e smoke test em Windows limpo; ou
2. exigir BitLocker/Device Encryption no computador, proteger backups separadamente e registrar formalmente o risco residual.

O teste deve cobrir abertura com chave correta, rejeição de chave errada, corrupção, migração, restauração e perda controlada de segredo. Até esse gate passar, a interface deve identificar o ambiente como demonstração.
