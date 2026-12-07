# Decisões permanentes de arquitetura do TradeFlow

Decididas pelo dono do projeto (Rogerio Lima) em 07/12/2026. **São permanentes: ninguém, nem a IA, pode mudá-las.**
Complementam `docs/REGRAS-PERMANENTES.md` (que continua imutável e acima destas).
`npm run verificar` confere a impressão digital deste ficheiro e as regras automáticas abaixo (`scripts/decisoes.js`).

| # | Decisão |
|---|---|
| D1 | Um só ecossistema (Principal, Campo, CRM, KubuKa, QUERO) com **uma única fonte da verdade**. |
| D2 | Publicação **100% na Vercel**. O Base44 é só leitura até a migração terminar e depois é desligado. |
| D3 | Base de dados na nuvem: **Turso** (compatível com SQLite). O esquema é `db/esquema/*.sql`; ficheiros aplicados nunca se alteram, só se acrescentam novos. |
| D4 | Fotos e ficheiros novos: **Vercel Blob**, uma pasta por empresa; uma empresa nunca lê ficheiros de outra. As fotos antigas do Base44 são copiadas antes de o desligar. |
| D5 | Equipas no terreno (promotor, motorista, vendedor): **app Capacitor offline-first**, com base SQLite no telemóvel e fila de envio idempotente. Escritório, supervisão e clientes: site na Vercel. **O mesmo código** para os dois. |
| D6 | Os ecrãs são **exportáveis como ficheiros estáticos**: nenhuma página lê cookies/cabeçalhos nem é gerada por pedido; os dados vêm sempre da API; registos abrem por parâmetro (`/r/<recurso>/ver?id=…`). |
| D7 | Sessão única no servidor: **cookie** no site, **token Bearer** na app; o servidor valida sempre e cada empresa só vê os seus dados. |
| D8 | Dependências da app nativa ficam **só em `movel/package.json`**; o projeto web mantém a lista autorizada da regra R11. |
| D9 | Offline: a fila é **por pessoa** (nunca se envia em nome de outro); a sessão guardada no aparelho tem só dados públicos. |
| D10 | IA com **chave própria** por uma porta única no servidor; a chave nunca vai para o aparelho. A IA só lê e sugere: cupões, stock, preços e quantidades são calculados por código. Mudanças propostas pela IA passam pelas permissões, auditoria e histórico, com confirmação. |
| D12 | **Segurança é primordial.** Todo o desenvolvimento segue o ciclo de desenvolvimento seguro (S-SDLC) descrito em `docs/SEGURANCA.md`: requisitos e modelo de ameaças antes de cada módulo, código com verificações automáticas, testes de permissões e isolamento entre empresas, revisão de dependências, publicação só com a auditoria aprovada, e resposta a incidentes. Tráfego sempre por HTTPS (TLS); cookies `Secure` em produção. |
| D13 | **Auditoria de segurança diária** (OWASP Top 10, segredos, dependências e todas as regras e decisões permanentes) com `npm run auditoria`, agendada uma vez por dia; cada relatório fica guardado em `docs/auditorias/`. Uma falha crítica ou alta bloqueia a publicação até ser corrigida. |
| D14 | **TypeScript estrito em todo o código** (`strict`, `noUncheckedIndexedAccess`). **Proibido `any`**; `unknown` só quando inevitável e com o comentário `tipo-unknown: <motivo>`; proibido `@ts-ignore`/`@ts-nocheck`/`@ts-expect-error`. **Toda a entrada de fora** (corpo dos pedidos, ficheiros importados, respostas de IA, dados do Base44) é validada com **Zod**. Ficheiros novos só em `.ts/.tsx`; o número de ficheiros JavaScript só pode descer até zero (exceto os dois verificadores bloqueados). Bibliotecas só da lista autorizada (R11), JavaScript puro. |
| D15 | **Reutilizar antes de construir.** Antes de criar qualquer módulo, componente, ferramenta ou automação, pesquisa-se no GitHub (e no npm) se já existe algo para copiar ou em que apoiar. O resultado fica registado em `docs/REUTILIZACAO.md` (o que se encontrou, licença, e porque se usa ou não). Só se reutiliza código com licença permissiva (MIT, Apache-2.0, BSD), com atribuição, e sempre dentro das regras R11 e D14 (sem `any`, só JavaScript puro). |
| D11 | Cópia local no Termux: **réplica própria** (SQLite local que puxa da nuvem e envia pela fila idempotente), sem depender de binários que não existam para Android. |
