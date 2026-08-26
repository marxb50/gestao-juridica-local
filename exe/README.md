# Executável portátil

Execute `gestao-juridica-local.exe` em um computador com Windows 10 ou 11 de 64 bits. Não é necessário instalar Node.js, pnpm ou qualquer dependência de desenvolvimento.

O aplicativo salva automaticamente o banco SQLite no perfil local do Windows, normalmente em `%APPDATA%\gestao-juridica-local\gestao-juridica.sqlite3`. O banco não fica dentro do executável; por isso, copiar apenas `gestao-juridica-local.exe` para outro computador não transfere os dados existentes.

Para gerar novamente o arquivo e seu checksum:

~~~powershell
pnpm package:exe
~~~

Compare o SHA-256 de `gestao-juridica-local.exe` com `SHA256SUMS.txt` antes de distribuir. Esta versão não possui assinatura digital nem criptografia integral do banco e deve continuar usando somente dados fictícios.
