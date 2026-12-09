# Autorizações do dono para alterar ficheiros bloqueados

Registo obrigatório de cada vez que um ficheiro protegido por SHA-256 é alterado. Só o dono autoriza.

## 07/12/2026 — TypeScript, Zod e bibliotecas (autorizado por Rogerio Lima, mudança única)
Pedido do dono: "Quero tudo em typescript"; "Evitar ao máximo usar any ou unknown, usar libs de validação como zod,
encontre libs para facilitar as outras funcionalidades". Resposta à pergunta: **"Autorizo esta mudança única"**;
bibliotecas: Base, Formulários e dados, Nuvem, Serviços — **"Pode adicionar, mas não mudar"**.

Alterado (só o necessário; nenhuma regra foi removida nem enfraquecida):
- `AGENTS.md` linha 19: "JavaScript (JSX), sem TypeScript" → "TypeScript estrito (migração gradual a partir de JS; ver D14)".
- `scripts/regras.js`:
  - passa a verificar também `.ts/.tsx/.mts` (antes o código TypeScript escaparia a todas as regras);
  - compara caminhos sem extensão (as mesmas regras valem para `api.js`/`api.ts`, `route.js`/`route.ts`, etc.);
  - lista R11: **acrescentadas** `typescript, zod, @types/react, @types/react-dom, @types/node, react-hook-form,
    @hookform/resolvers, @tanstack/react-query, idb, @vercel/blob, @tursodatabase/serverless, resend, web-push,
    @types/web-push, papaparse, @types/papaparse` (todas JavaScript puro; nenhuma removida).
- `scripts/guardiao-regras.js`: nova impressão SHA-256 de `scripts/regras.js` (a de `docs/REGRAS-PERMANENTES.md` não mudou).

Verificado: o verificador continua a recusar violações (ex.: `fetch` num componente `.tsx` → R3).
Nota técnica: TypeScript 7 não tem versão para Android (Termux); usa-se **TypeScript 6** (JavaScript puro).

## 08/12/2026 — Semgrep: 3 falsos positivos regex_dos nos verificadores trancados (autorizado por Rogerio Lima)
Pergunta: tirar da análise de segurança só os 3 avisos ReDoS em `scripts/regras.js` (linha 58) e `scripts/decisoes.js`
(linhas 49–50)? Resposta do dono: **"Pode tirar da analise de segurança"**.

Motivo: as regex só correm no `verificar`/CI sobre ficheiros do próprio repositório; nunca recebem dados de utilizadores
nem fazem parte da aplicação em produção (pior caso: a verificação demorar mais).

Alterado: só `.github/workflows/auditoria-diaria.yml`. Os dois ficheiros continuam a ser analisados por todas as outras
regras do Semgrep; apenas a regra `ajinabraham.njsscan.dos.regex_dos.regex_dos` é ignorada neles. Nenhum ficheiro trancado
foi alterado e nenhuma impressão SHA-256 mudou.

## 08/12/2026 — Regra P8: achados vão para Issues do GitHub (autorizado por Rogerio Lima, mudança única)
Pedido do dono: "Controle achados por Issues no Github, defina isso como regra permanente para nada ficar perdido."
Pergunta: acrescentar a regra P8 ("todo achado vira Issue no GitHub") ao `docs/REGRAS-PERMANENTES.md`? Resposta: **"Sim"**.

Alterado (só acréscimo; nenhuma regra foi removida nem enfraquecida):
- `docs/REGRAS-PERMANENTES.md`: nova secção P8; P7 passa a proteger também a P8 ("P1–P6 nem P8").
- `scripts/guardiao-regras.js`: impressão SHA-256 do ficheiro atualizada para a nova versão.
