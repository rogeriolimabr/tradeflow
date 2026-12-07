# Segurança do TradeFlow — ciclo de desenvolvimento seguro (S-SDLC)

Decisões permanentes D12 e D13. Aplica-se a todo o código, pessoas e IA.

## 1. Requisitos e desenho (antes de escrever código)
- Cada módulo novo começa com um **modelo de ameaças** curto (secção 6): que dados toca, quem pode ler/escrever,
  como uma empresa poderia ver dados de outra, o que acontece sem internet, o que um atacante ganharia.
- Dados mínimos: só se guarda o que a operação precisa. Nunca dados de pagamento nem documentos de identidade.
- Permissões declaradas no módulo (`permissoes`) e escopo por empresa/colaborador (`escopo`).

## 2. Código
- Toda a API passa por `rota()`: autenticação, CSRF, limites de tamanho e erros sem detalhes internos.
- SQL só com parâmetros (`?`); nomes de tabela/coluna só pelo validador interno (`#ident`).
- Nada de `eval`, `new Function`, execução de comandos, HTML injetado (exceto o script fixo do tema).
- Segredos só em variáveis de ambiente da Vercel; nunca no repositório nem no aparelho.
- Ficheiros enviados: verificação do tipo real (bytes iniciais), tamanho máximo, pasta por empresa.

## 3. Verificação (automática)
- `npm run verificar`: regras e decisões permanentes, verificações estáticas de segurança, testes (incluindo
  permissões e isolamento entre empresas) e build.
- `npm run auditoria`: auditoria completa (OWASP Top 10, segredos, dependências, regras) com relatório em
  `docs/auditorias/AAAA-MM-DD.md`. Corre **uma vez por dia** (GitHub Actions) e antes de cada publicação.

## 4. Publicação
- Só se publica com `npm run auditoria` sem falhas CRÍTICAS ou ALTAS.
- Cabeçalhos de segurança obrigatórios no site: CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy.
- Cookies `HttpOnly`, `SameSite=Strict` e `Secure` na Vercel; app nativa só por token e só a partir das origens da app.

## 5. Operação e incidentes
- Auditoria e histórico de cada alteração (quem, quando, antes/depois) — nunca se apagam.
- Incidente: 1) conter (revogar sessões/tokens, desativar o acesso), 2) avaliar o que foi exposto,
  3) corrigir e acrescentar um teste que o apanhe, 4) registar em `docs/auditorias/incidentes.md`.

## 6. Modelo de ameaças (modelo para cada módulo)
| Pergunta | Resposta |
|---|---|
| Que dados guarda? Algum sensível? | |
| Quem lê / cria / edita / arquiva? | |
| Como garante que uma empresa não vê outra? (teste?) | |
| O que funciona sem internet e como evita duplicados? | |
| Que entradas vêm de fora (ficheiros, IA, importações)? Como são validadas? | |
| Que limites de uso existem (abuso, custos de IA)? | |
