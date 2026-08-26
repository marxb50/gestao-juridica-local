# Gestão Jurídica Local 0.4.0

## Novidades

- **Salvar dados:** cria um backup consistente `.jurislocal` na pasta escolhida, incluindo alterações presentes no WAL do SQLite.
- **Anexar programa antigo:** valida, migra e restaura um backup da aplicação sem usar o executável como arquivo de dados.
- **Resetar tudo:** exige a frase `RESETAR`, apaga registros e histórico e mantém somente um usuário fictício em uma base vazia.
- **Operação local:** a versão pública não inclui integrações externas nem comunicação de rede.

## Compatibilidade e limites

- Windows 10/11 de 64 bits.
- Os backups são criados e restaurados somente por ação explícita do usuário.
- O executável ainda não possui assinatura digital e o banco SQLite não possui criptografia integral. Use somente dados fictícios.
