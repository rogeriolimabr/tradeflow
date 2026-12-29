# Reutilizar antes de construir — diário de pesquisa (decisão D15)

Cada entrada: o que se ia construir, o que existe no GitHub/npm, licença e decisão. `npm run decisoes` exige
uma entrada para cada módulo em `src/modulos/` e para cada ferramenta nova em `scripts/`.

## 07/12/2026 — Migração JavaScript → TypeScript
- **airbnb/ts-migrate** (MIT, ~5,5 mil estrelas): converte projetos inteiros de uma vez, mas resolve os erros
  inserindo `any` (`$TSFixMe`) e `@ts-ignore`. **Não usado**: viola a D14. Ficou a ideia de migrar com `allowJs`
  (JS e TS lado a lado), que já seguimos.
- **Decisão:** ferramenta própria `scripts/migrar-ts.ts` (renomeia e corrige imports) + tipagem à mão, sem `any`.

## 07/12/2026 — Auditoria de segurança diária
- **google/osv-scanner** (Apache-2.0): vulnerabilidades das dependências, base OSV. **Usado** na auditoria diária.
- **gitleaks/gitleaks** (MIT): segredos em todo o histórico Git. **Usado** pela linha de comandos
  (a Action oficial pede licença para organizações).
- **Semgrep Community Edition** (motor LGPL-2.1; regras com licença própria, uso interno permitido):
  padrões de código inseguro (`p/default`, `p/nodejsscan`). **Usado** na auditoria diária.
- **CodeQL**: grátis só em repositórios públicos. **Não usado** enquanto o repositório for privado.
- O nosso `scripts/auditoria-seguranca.js` continua: verifica o que estas ferramentas não sabem
  (regras e decisões permanentes, isolamento entre empresas, rotas públicas autorizadas).

## 07/12/2026 — App offline (Capacitor)
- **@capacitor-community/sqlite** (MIT): SQLite nativo. **Usado** (já escolhido em `movel/`).
- **PowerSync Capacitor SDK**: sincronização completa, mas exige o serviço PowerSync (infraestrutura e custo
  extra). **Não usado** para já.
- **RxDB**: o armazenamento SQLite é pago ("premium"). **Não usado**.
- **Cap-go capacitor-offline-first** (guia): a fila de saída com chave de idempotência, um só envio de cada vez e
  manter os itens na fila quando a sessão expira (401) — **já é o que a nossa fila faz**. Adotado também: ficheiros
  grandes (fotos) no sistema de ficheiros, não dentro das linhas SQLite (próxima etapa).

## 07/12/2026 — Turso na Vercel
- **tursodatabase/nextjs-turso-starter** (modelo oficial da Vercel) e **@tursodatabase/serverless** (só `fetch`,
  sem binários nativos). **Usado como referência** para a camada de dados na Vercel.
- **@tursodatabase/vercel-experimental**: réplica parcial nas funções. **Não usado** (experimental).

## Módulos construídos antes da D15 (reavaliar na migração de cada um)
- **organizacao, pdv, catalogo, campo, crm, quero, kubuka, acesso** — construídos antes da regra. Na migração de
  cada módulo para TypeScript/Turso, pesquisar alternativas e acrescentar aqui a decisão.

## 07/12/2026 — T1: Acesso/servidor em TypeScript com Zod
- Nada novo a construir: validação com o `zod` já adotado (D14) e `validar()` do núcleo; migração com `scripts/migrar-ts.ts`
  (ver entrada de migração acima). Hash de senha segue `node:crypto` scrypt, sem dependência extra.

## 07/12/2026 — Ficheiros na Vercel (T5)
- **@vercel/blob** (Apache-2.0, SDK oficial da Vercel): armazenamento de objetos. **Usado**, em modo `private`
  (leitura só pelo nosso serviço, que confere a empresa), ativo quando existe `BLOB_READ_WRITE_TOKEN`.
- **S3/R2 + SDK AWS**: mais configuração e outra conta. **Não usado** — o Blob já está ligado ao projeto Vercel.
- **Decisão:** `ArmazenamentoBytes` (disco | Blob) dentro de `arquivos.ts`; disco continua no Termux e nos testes.
## 07/12/2026 — T3+T4: base central Turso com réplica local
- Avaliado: `@libsql/client`/`libsql` (réplica embutida oficial, síncrona) — melhor encaixe, mas não está na lista de
  dependências autorizadas (R11, ficheiro trancado). PowerSync/ElectricSQL — exigem servidor próprio, recusados.
- Usado: `@tursodatabase/serverless` (autorizado) só como transporte HTTP. A réplica é nossa e pequena
  (`src/nucleo/servidor/replica.ts`): mantém o SQLite local com todas as regras da base e o resto do código síncrono.
- Se o dono autorizar `@libsql/client`, a réplica pode passar a usar a sincronização oficial do Turso.

## T13 · Check diário (ficha por visita)
- Procurado: pacotes de checklist/auditoria de loja em GitHub/npm; nenhum cobre as regras do CheckDiario (loja fechada, ficha de papel, relógio, gerente). Reutilizado o que já existe no repositório: `definirRecurso`, `escopoDoColaborador`, `fixarColaborador`, padrões de reabastecimentos/vencimentos. Nada novo instalado.

## T13b · Itens do check (CheckItem)
- Procurado: bibliotecas de auditoria de prateleira/stock; nenhuma cobre a regra stock ≥ frente nem o estado por validade do Base44. Reutilizado `definirRecurso`, `escopoDoColaborador`, `fixarColaborador`, `dataDeLuanda`. Nada novo instalado.

## 07/12/2026 — Cobrança de pendências (T22)
- Recurso novo dentro do módulo Organização sobre o motor de recursos existente; nada externo a reutilizar (regra de negócio própria). **Decisão:** sem dependência nova.

## 08/12/2026 — Metas mensais (T19)
- Recurso novo no módulo Organização sobre o motor existente (`definirRecurso`, `ehAdmin`); regra de negócio própria, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Contratos (T20)
- Dois recursos novos no módulo Organização sobre o motor existente; regra de negócio própria (totais, IVA, retenção), nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Ata diária de melhorias (T24)
- Três recursos novos no módulo Organização (por empresa: o motor só mostra a não-admin o que é da sua empresa) sobre o motor existente; correção do quiz é regra própria, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 07/12/2026 — Máquina OCI para os turnos B e C (scripts/oci/)
- Avaliado: Vercel Sandbox (45 min por sessão e 5 h de CPU/mês no plano grátis — curto), GitHub Actions com
  `anthropics/claude-code-action` (exige chave de API, não a assinatura). Usado: o instalador oficial do Claude Code
  (`claude.ai/install.sh`), `claude setup-token` para a assinatura e `gh` oficial; o laço (`turno.sh`) é nosso e mínimo.
- 2026-12-08 · T13e · SHA-256 em JS puro (checkitens.ts, ~20 linhas, testado contra node:crypto): o ficheiro é partilhado com o navegador (regra M3 proíbe node:crypto); não se acrescentou dependência.

## 08/12/2026 — Ficha de cadastro e crachá (T23)
- Um recurso novo no módulo Organização sobre o motor existente; estado, matrícula e dados do QR são regras próprias, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Formação (T25)
- Três recursos novos no módulo Organização sobre o motor existente; ID do YouTube, score e código do certificado são regras próprias (código com `crypto.getRandomValues`, sem dependência). **Decisão:** sem dependência nova.

## 08/12/2026 — Suporte e dificuldades (T27)
- Dois recursos novos no módulo Organização sobre o motor existente; carimbos de resolução e escopo por solicitante são regras próprias, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Plano de incentivo (T31)
- Dois recursos novos no módulo Organização sobre o motor existente; total, fecho e congelamento são regras próprias, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Recrutamento (T34)
- Dois recursos novos no módulo Organização sobre o motor existente; regras de decisão, idade mínima e protocolo são próprias, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — SLA configurável e responsável automático (T13h)
- Recurso novo sobre o motor existente e duas regras puras copiadas da lógica de atribuirResponsavelPrazo do Base44; nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Promotoras (T35)
- Dois recursos novos no módulo Organização sobre o motor existente; token com `node:crypto`, trocas de estado e anti-duplicação são regras próprias, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Avaliações de supervisores e semanais (T36)
- Dois recursos novos no módulo Organização sobre o motor existente; nota ponderada, semana fechada em Luanda e critérios por função são regras próprias copiadas das funções do Base44, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Evidência e validação de ocorrências (T13i)
- Extensão do recurso `ocorrencias` sobre o motor existente; evidência por tipo e carimbo de validação são regras copiadas de Ocorrencias.jsx do Base44, nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Rotinas de contratos e cobrança (T39a)
- Funções puras copiadas das funções do Base44 (verificarContratosPrePagosExpirando, alertaFimContrato, cobrancaDiariaPendencias); nada externo a reutilizar (regras de negócio próprias; zod já no projeto). **Decisão:** construir.

## 08/12/2026 — Travas de crédito do pedido (T52)
- Regras puras novas em quero/regras.js copiadas de pedidoOlive/condicaoPagamentoOlive do Base44; nada externo a reutilizar. **Decisão:** sem dependência nova.

## 08/12/2026 — Fila de atribuições a confirmar (T13m)
- Regras copiadas de AtribuicaoConfirmar/gerirAtribuicoesLojas do Base44; nada externo a reutilizar. **Decisão:** construir sobre o núcleo (definirRecurso).

## 08/12/2026 — Pagamentos e despesas (T54a)
- Regras copiadas de pagamentoOlive e despesaOlive do Base44; nada externo a reutilizar. **Decisão:** construir sobre o núcleo (definirRecurso).
- T18a: nada a reutilizar do GitHub; regra copiada de limparMidiasExpiradas (Base44, só leitura) e escrita à mão (função pura de 10 linhas).

## 08/12/2026 — Roteiro diário como recurso (T14d)
- Regras copiadas de RoteiroDiario/gerarRoteirosDiariosFixos do Base44; nada externo a reutilizar. **Decisão:** construir sobre o núcleo (definirRecurso).

## 08/12/2026 — Candidatura por vídeo/tag (T40d)
- Regras copiadas de campanhasCandidatarVideo do Base44 (só leitura); nada externo a reutilizar (semana ISO é função pura de 6 linhas). **Decisão:** função pura testada, sem dependência.

## 08/12/2026 — Distribuição de roteiros (T14h)
- Regras copiadas de distribuirRoteiros do Base44 (só leitura); haversine + vizinho mais próximo + 2-opt são funções puras curtas, sem dependência. **Decisão:** função pura testada.

## 08/12/2026 — Ciclo de convite e acesso da equipa (T53b)
- Regras copiadas de fichaCadastralOlive/validacaoAcessoOlive do Base44 (só leitura); nada externo a reutilizar. **Decisão:** função pura testada, sem dependência.

## 08/12/2026 — Pesquisa do repositor e preço da concorrência (T16a)
- Regras copiadas de pesquisaRepositorBlocos.ts, registrarPesquisaRepositor e gerirPrecoConcorrenteLoja do Base44 (só leitura); nada externo a reutilizar. **Decisão:** funções puras testadas, sem dependência.

## 08/12/2026 — Recurso de reembolsos (T54c)
- Liga as regras puras de reembolso.ts (T54b) ao servidor; segue o padrão dos recursos quero_pagamentos/quero_vendas; nada externo a reutilizar. **Decisão:** recurso próprio, sem dependência.

## 08/12/2026 — Recurso de alertas KUBUKA (T56b)
- Liga ao servidor a regra de ruptura (ruptura.ts, T56a); réplica de AlertaOlive do Base44 (só leitura); mesmo padrão dos outros recursos; nada externo a reutilizar. **Decisão:** recurso próprio, sem dependência.

## 08/12/2026 — Recurso contas contratantes (T58b)
- Liga ao servidor as regras do portal (portal-cliente.ts, T58a); réplica de ContaContratante do Base44 (só leitura); mesmo padrão dos outros recursos; nada externo a reutilizar. **Decisão:** recurso próprio, sem dependência.

## 08/12/2026 — Falhas de stock e avisos de atenção (T28)
- Réplica de FalhaGuardarStock e AvisoAtencao do Base44 (só leitura); mesmo padrão dos outros recursos do Campo; nada externo a reutilizar. **Decisão:** recursos próprios, sem dependência.

## 08/12/2026 — Marketing: influenciadores, campanhas e publicações (T59b)
- Regras de marketingOlive do Base44 (só leitura), já extraídas em src/modulos/crm/marketing.ts (T59a); nada externo a reutilizar. **Decisão:** construir sobre o núcleo (definirRecurso) e reusar as regras puras.

## 08/12/2026 — Anulação manual (T55c)
- Regras puras da réplica de anularOlive; nada externo a reutilizar. **Decisão:** módulo próprio, sem dependência.

## 08/12/2026 — RBAC configurável por empresa (TRBACa)
- **CASL / casbin / accesscontrol** (MIT/Apache-2.0): motores de permissões. **Não usados**: o `pode()` do núcleo já é o ponto único e a decisão é uma consulta a uma matriz função→recurso→ação guardada como dado; um motor extra traria dependência e outro modelo de regras. **Decisão:** regras puras próprias em src/nucleo/rbac.ts.

## 08/12/2026 — Cancelamento em lote de vendas (T55e)
- Regras de cancelarVendasLoteOlive do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regra pura própria e reuso do serviço quero.anularPedido, sem dependência.

## 08/12/2026 — Tarefas de prospeção (T62c)
- Regras de TarefasProspeccao/classificarVisitaOlive do Base44 (só leitura); nada externo a reutilizar (a chamada à IA fica para o ecrã). **Decisão:** regras puras próprias, zod já existente.

## 14/12/2026 — Stock e preços de loja (T45)
- Regras de estoqueCampo.ts e entidades ContagemStockCampo/PrecoLojaCampo/PedidoReposicaoLoja do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias e recursos no padrão do módulo campo, sem dependência nova.

## 14/12/2026 — Pesquisa semanal (T46)
- Regras de pesquisaFuncao.ts e da função pesquisaCampo, entidades PesquisaSemanalCampo/PerguntaPesquisaSemanal/RespostaPesquisaSemanal do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias e recursos no padrão do módulo campo, sem dependência nova.

## 14/12/2026 — Plano de ação, banco de perguntas e pesquisa do consumidor (T46)
- Entidades PlanoAcaoPesquisa/BancoPerguntaPesquisa/PesquisaConsumidor e função pesquisaConsumidorCampo do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias em campo/pesquisa-extra.ts, recursos no padrão do módulo campo.

## 14/12/2026 — Selos e performance (T47)
- selosCampo.ts, performanceCampo.ts e entidades SeloConquistaCampo/EventoPerformanceCampo do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias em campo/selos.ts, recursos no padrão do módulo campo.

## 14/12/2026 — Reconhecimento, destaque do dia e perfil de performance (T47c–e)
- reconhecimentoPeerCampo, destaqueDiarioCampo e entidades ReconhecimentoPeer/DestaqueDiarioCampo/PerfilPerformanceCampo do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias (campo/reconhecimento-peer.ts, destaque-diario.ts, selos.ts), recursos no padrão do módulo campo; o perfil é calculado dos eventos, sem tabela própria.

## 14/12/2026 — Quiz de formação do campo (T48)
- Entidades PerguntaQuizCampo/TentativaQuizCampo/PerguntaQuizCowbell/TentativaQuizCowbell do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras próprias (campo/quiz.ts), recursos no padrão do módulo campo.

## 14/12/2026 — Quiz Cowbell (T48b)
Sem biblioteca externa: réplica das regras de treinamentoProdutosCowbell (Base44) sobre o mesmo padrão do quiz de formação (T48a).

## 14/12/2026 — Acessos do campo (T49a)
Sem biblioteca externa: réplica das regras de PedidoAcessoCampo e ContaSemPerfilCampo (Base44) sobre o mesmo padrão dos recursos de campo.

## 14/12/2026 — Rede social interna (T32)
- PostRedeSocial/StoryRedeSocial do Base44 (só leitura); nada externo a reutilizar. **Decisão:** recursos próprios no módulo Organização, comentários como recurso à parte (no Base44 vivem dentro do post) para terem autor e hora do servidor.

## 14/12/2026 — TV TradeFlow (T51)
Sem biblioteca externa: réplica das regras de CanalTVTradeFlow, ConteudoTVCowbell e AnuncioTVCowbell (Base44, só leitura) sobre o padrão de recursos do Campo; regras puras em campo/tv.ts.

## 14/12/2026 — Carteira pré-paga (T33)
- Wallet/Transaction e as funções debitoDiarioWallets, recarregarWallet e aprovarRecarga do Base44 (só leitura); nada externo a reutilizar. **Decisão:** recursos próprios no módulo Organização, regras puras testáveis em carteira.ts; sem agendador (como as outras rotinas).

## 29/12/2026 — Auditoria de edição do CRM (T58p)
- oliveAuditoriaEdicao.ts do Base44 (só leitura); nada externo a reutilizar. **Decisão:** regras puras em crm/auditoria-edicao.ts (snapshot, decisão de publicar/recuperar), sem gravar nada ainda.
