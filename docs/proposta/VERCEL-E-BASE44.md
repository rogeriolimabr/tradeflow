# TradeFlow 100% Vercel — o que ainda depende do Base44 e plano de saída

Levantamento feito em 07/12/2026, só leitura, nos apps Base44 do ecossistema.

## 1. Tamanho real do que está no Base44

| App Base44 | Entidades | Funções de servidor | IA usada |
|---|---|---|---|
| TradeFlow (principal) | ~300 | ~200 | InvokeLLM (dezenas), ExtractData, TranscribeAudio, GenerateSpeech, agentes |
| TradeFlow Campo | ~120 (inclui **Cowbell 30 Anos**: FaturaTroca, ParticipanteVoucher, MovimentoCupao…) | ~100 | InvokeLLM (leitura de faturas, quizzes, relatórios), 3 agentes (um com CRUD total) |
| TradeFlow CRM (Olive) | — | dezenas | InvokeLLM (classificar visitas, prospeção de salões com pesquisa web), assistente |
| KUBUKA | — | ~10 | InvokeLLM (rotas, aprovações), agente "construtor" |
| Demanda (QUERO?) | — | ~20 | InvokeLLM (negociação), GenerateVideo, Stripe (pagamentos) |
| TradeFlow GPT | — | poucas | InvokeLLM (chat) |

Migrado até agora para o TradeFlow 2.0: cadastros, campo (visitas, levantamentos, fotos, ponto, roteiros,
ocorrências) e a conta real do CRM (Olive Oil). **O resto ainda não foi migrado.**

## 2. Serviços do Base44 que precisam de substituto

| Base44 | Substituto na Vercel | Nota |
|---|---|---|
| Base de dados (entidades) | Turso (SQLite na nuvem) | decidido |
| Ficheiros (UploadPublic/PrivateFile, CreateFileSignedUrl) | Vercel Blob | decidido. **As fotos antigas estão guardadas no Base44: têm de ser copiadas antes de desligar o Base44** |
| InvokeLLM, ExtractData, TranscribeAudio, GenerateSpeech | API de IA com chave própria (porta única `ia`) | decisão pendente: fornecedor |
| Agentes (flow_promotora, ia_proprietario…) | Assistente próprio com ferramentas que passam pelas regras (permissões, auditoria, sem apagar) | o agente atual com CRUD total viola as regras permanentes |
| SendEmail | Serviço de e-mail com chave (ex.: Resend) | pendente |
| SendPushNotification | Web Push | pendente |
| Automações / tarefas agendadas | Vercel Cron | |
| Login Base44 | Módulo Acesso do TradeFlow (já existe) | cada pessoa recebe senha temporária |
| Stripe (Demanda) | API Stripe direta | só se o QUERO for usar pagamentos |

## 3. IA com chave própria — desenho proposto

- Uma porta única no servidor (`src/nucleo/servidor/ia.js`): `texto`, `json(schema)`, `ler_imagem`, `ler_documento`,
  `transcrever`, `falar`. Os módulos nunca chamam o fornecedor diretamente — trocar de fornecedor é mudar um ficheiro.
- Chave só em variável de ambiente da Vercel; nunca no navegador.
- Limite por utilizador e registo de consumo (tabela nova `ia_consumo`), como o Base44 já fazia com ConsumoIA.
- **A IA só lê e sugere; números (cupões, stock, preços) são sempre calculados por código** — como a mecânica Cowbell já faz.
- Ações sobre dados propostas pela IA passam por `registros` (permissões, auditoria, histórico) e pedem confirmação.

## 4. Termux com cópia local (embedded replica)

- As réplicas embutidas do Turso: leituras locais, **escritas vão para a nuvem** (sem internet não gravam, a não ser no modo beta de escrita offline).
- O pacote oficial (`@libsql/client`) publica binários para Linux glibc/musl, macOS e Windows; **o Termux (Android) não está na lista**.
  Precisa de teste no telemóvel antes de prometer.
- Alternativa garantida e sem dependências: réplica própria — o Termux continua com o SQLite local (já funciona),
  puxa da nuvem as alterações por `atualizado_em`/`versao` e envia as suas escritas pela mesma fila idempotente do Campo.

## 5. Offline — análise do Campo e correções feitas

| Situação | Antes | Agora |
|---|---|---|
| Registar com a app aberta e sem rede | Funcionava | Igual |
| **Abrir a app sem internet** | **Ficava preso a carregar** | Abre com a última sessão e mostra aviso |
| Telemóvel partilhado | A fila de uma pessoa podia ser enviada pela sessão de outra | Fila por pessoa; os registos dos outros ficam à espera do dono |
| Novo dia sem internet | Mostrava o roteiro de ontem sem aviso | Aviso claro; cada registo leva a data e hora reais |
