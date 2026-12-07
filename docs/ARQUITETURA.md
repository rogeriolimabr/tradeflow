# Arquitetura do TradeFlow

```
            ┌──────────────────────── src/app (páginas e API finas) ────────────────────────┐
            │  /r/[recurso]  /r/[recurso]/[id]  …            /api/r/[recurso]/…  /api/auth/… │
            └──────────────┬───────────────────────────────────────────────┬─────────────────┘
                           │ componentes genéricos                         │ rota()
            ┌──────────────▼──────────────┐                 ┌──────────────▼──────────────┐
            │ components/recurso + comum  │                 │ núcleo/servidor             │
            │ lista, ficha, formulário,   │                 │ registros (gravação+ganchos)│
            │ filtros, importador, painel │                 │ leitura, painel, planilhas, │
            └──────────────┬──────────────┘                 │ auditoria, store            │
                           │ leem as declarações             └──────────────┬──────────────┘
            ┌──────────────▼────────────────────────────────────────────────▼──────────────┐
            │ núcleo/registro.js  ←  src/modulos/index.js (e modulos/servidor.js)           │
            └──────────────┬──────────────┬───────────────┬────────────────┬───────────────┘
                     organizacao         pdv          catalogo           acesso    (+ CRM, QUERO,
                                                                                  KUBUKA, Campo…)
```

- **Núcleo** (`src/nucleo`): motor genérico. Não sabe o que é uma loja ou um produto.
- **Módulos** (`src/modulos`): o negócio. Declaram o que existe e como se comporta.
- **Interface**: componentes que funcionam para qualquer cadastro declarado.

## Declarar um cadastro (recurso)

```js
// src/modulos/<modulo>/recursos/<nome>.js
import { definirRecurso } from '../../../nucleo/definir.js';

export const visitas = definirRecurso({
  nome: 'visitas',                 // nome da coleção e da URL (/r/visitas)
  rotulo: 'Visitas', singular: 'Visita', icone: 'loja',
  campoTitulo: 'codigo',           // campo que identifica o registro nas listas e referências
  porEmpresa: true,                // (padrão) pertence a uma empresa
  descricao: 'Texto curto mostrado no topo da lista.',
  campos: [
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', obrigatorio: true, lista: true, busca: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [/* op('A', 'Aberta', 'verde') */], filtro: true },
  ],
  unicos: [['codigo']],            // únicos por empresa (unicosGlobais: true → no sistema todo)
  camposSecretos: [],              // nunca saem do servidor (ex.: senha_hash)
  validar: (r) => ({}),            // validação cruzada pura (corre no navegador e no servidor)
  opcaoAtiva: (r) => true,         // quem aparece nas listas de escolha de outros cadastros
  escopo: (r, { usuario, pode }) => true, // restrição extra DENTRO da empresa (ex.: o promotor só vê o que é seu)
  pendencias: [{ chave, rotulo, teste: (r) => bool }],       // painel "precisa de atenção"
  duplicados: [{ motivo, chave: (r) => 'texto' }, { motivo, detectar: (itensDaEmpresa) => [[...]] }],
  distribuicoes: [{ titulo, campo: 'estado', filtro: (r) => bool }],   // barras no painel
  importacao: { chaves: ['codigo'], sinonimos: { codigo: ['cod'] }, criarReferencias: [] },
  regras: { /* ganchos — ver abaixo */ },
  acoes: [ /* botões próprios na ficha — ver abaixo */ ],
});
```

Tipos de campo: `texto`, `textoLongo`, `email`, `telefone`, `numero`, `inteiro`, `moeda`,
`coordenada`, `booleano`, `enum`, `data`, `dataHora`, `ref`, `cor`, `ean`, `imagem`
(foto enviada pelo serviço `arquivos` — guarda `arq:<empresa>/<nome>` — ou endereço `https://`).
Opções de campo: `obrigatorio`, `padrao`, `min`, `max`, `opcoes`, `ref`, `refFiltro`, `lista`, `busca`,
`filtro`, `secao`, `ajuda`, `apenasAdmin`, `somenteLeitura`, `oculto`, `opcoesPermitidas(usuario)`.

## Ganchos de regra de negócio (`regras`)

| Gancho | Quando | O que recebe (`ctx`) |
|---|---|---|
| `semEmpresa(final)` | antes de gravar | registro final → `true` se não pertence a empresa |
| `antesDeGravar(ctx)` | criar e editar | `usuario, atual, valores, final, erros, pode(), falhar(), servicos` |
| `aoCriar(ctx)` | antes de inserir | `registro, simular` — o objeto devolvido vai na resposta |
| `antesDeArquivar(ctx)` | antes de arquivar | `atual` — use `falhar(status, msg)` para impedir |
| `depois(ctx)` | após gravar (em `excluir`, logo antes de remover) | `acao` (criar/editar/arquivar/restaurar/excluir), `registro`, `atual` |

Também em `ctx`: `entrada` (o que o cliente enviou) e `definir` (campos que só o servidor define).

Opções de `registros.criar/atualizar` para serviços de módulo:
- `{ definir: {...} }` — campos controlados pelo servidor (origem, número, estado), aplicados depois da validação;
- `{ porServico: true }` — o serviço já verificou a permissão à entrada (`registros.exigir`); usado para registos
  derivados (ex.: o promotor cria um levantamento e o sistema abre a ocorrência). Empresa continua obrigatória;
- `{ requestId }` — liga auditoria e histórico ao mesmo pedido.

`ctx.servicos` dá acesso aos serviços do núcleo e dos módulos de servidor (ex.: `ctx.servicos.acesso`).
Os ganchos ficam no ficheiro do recurso (partilhado), por isso **não importam código de servidor**:
recebem o que precisam por `ctx.servicos`.

## Ações próprias (`acoes`)

```js
acoes: [{
  chave: 'aprovar', rotulo: 'Aprovar', icone: 'acao', permissao: 'editar',
  confirmar: { titulo: 'Aprovar?', texto: '…', rotulo: 'Aprovar' },
  visivel: (registro, usuario) => registro.estado === 'PENDENTE',
  executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'produtos', registro.id, { status: 'ATIVO' }),
}]
```
A interface mostra o botão na ficha e chama `POST /api/r/<recurso>/<id>/acoes/<chave>`.
Se `executar` devolver `{ _segredo: { titulo, texto, itens, valor } }`, o valor é mostrado uma única vez.

## Criar um módulo novo (ex.: CRM, QUERO, KUBUKA, Campo)

1. `src/modulos/crm/recursos/contactos.js` … com `definirRecurso`.
2. `src/modulos/crm/index.js`:
   ```js
   export const crm = definirModulo({
     nome: 'crm', rotulo: 'CRM',
     recursos: [contactos, oportunidades],
     permissoes: { gestor: { contactos: ACOES_CRUD }, cliente: { contactos: SO_LEITURA } },
   });
   ```
3. Uma linha em `src/modulos/index.js`: `export const MODULOS = [organizacao, pdv, catalogo, crm, acesso];`
4. Serviços de servidor (integrações, cálculos pesados)? `src/modulos/crm/servidor/index.js` com
   `criarServidorCrm(nucleo) → { nome: 'crm', servicos }` e uma linha em `src/modulos/servidor.js`.
5. `npm run verificar`.

O menu ganha o grupo "CRM", as listas, fichas, formulários, filtros, exportação, importação,
histórico e painel passam a funcionar sem uma linha de interface.

**Ligações entre módulos** usam `ref`: um contacto do CRM pode apontar para `lojas` (PDV) ou para
`colaboradores` (Organização). Assim há uma única fonte da verdade — o mesmo cliente serve o CRM,
o QUERO e o KUBUKA.

## Base de dados (SQLite)

- Ficheiro único `data/tradeflow.db`, aberto com `node:sqlite` (vem no Node 22.13+; nada a compilar no Termux).
- O esquema está em `db/esquema/NNN_modulo.sql` e é aplicado por ordem no arranque. Um ficheiro já aplicado
  **não pode ser alterado** (o arranque recusa): mudanças entram num ficheiro novo com número maior.
- Cada campo declarado num módulo tem de existir como coluna (há teste que confere). Campo novo =
  `ALTER TABLE … ADD COLUMN` num ficheiro novo + o campo no recurso.
- Toda gravação do serviço `registros` é uma transação: registro + auditoria + versão no histórico
  (`historico_registros`) entram juntos ou não entram.
- Auditoria, histórico de versões, movimentos de stock e interações do CRM são só de acréscimo
  (triggers recusam UPDATE/DELETE).
- Cópia diária consistente em `data/backups/AAAA-MM-DD/tradeflow.db` (últimos 7 dias).
- Dados antigos em JSON são migrados sozinhos no primeiro arranque, com cópia em `data/backups/json-antes-sqlite-*`.

## Módulos atuais

| Módulo | Recursos | API pública |
|---|---|---|
| organizacao | empresas (inquilino), equipes, colaboradores | `opcoes.js`: FUNCOES, FUNCOES_CHEFIA, FUNCOES_CAMPO |
| pdv | lojas | `regras.js`: temGps, gpsGenerico, dentroDoRaio, lojasMuitoProximas |
| catalogo | marcas, produtos | `opcoes.js` |
| campo | roteiros, visitas, levantamentos, fotos_visita, ponto (+ sincronização offline e "dia de trabalho") | `opcoes.js`, `regras.js`: avaliarCheckin, escopoDoColaborador, instanteDeLuanda… |
| campo (ocorrências) | ocorrencias + relatório (`GET /api/campo/relatorio`) | `opcoes.js`: TIPO_OCORRENCIA, STATUS_OCORRENCIA |
| crm | crm_clientes, crm_condicoes_pagamento, crm_oportunidades, crm_interacoes | `regras.js`: procurarCliente; serviço `crm.obterOuCriarCliente`, `crm.registrarInteracao` |
| kubuka | viaturas, motoristas, locais, movimentos, entregas, itens | serviço `kubuka.planearEntrega`, `sair`, `entregar`, `recusar`, `cancelar`, `saldos` |
| quero | pedidos, itens, demandas, ofertas | serviço `quero.criarPedido` (fluxo completo), `confirmar`, `novaEntrega`, `cancelar` |
| acesso | usuarios (+ sessões, login, primeiro acesso) | `papeis.js`: PAPEIS, papeisAtribuiveis |

## TradeFlow Campo (offline-first)

```
telemóvel ──► /campo (PaginaCampo) ──► useDiaCampo ──► fila (IndexedDB) ──► POST /api/campo/sincronizar
                 ▲                          │                                      │ registros.criar/atualizar
                 └─ GET /api/campo/hoje ◄───┘ (cópia local do dia)                  ▼ (regras, auditoria, histórico)
```
- Cada operação feita no telemóvel tem `client_id`: reenviar nunca duplica (índice único na base).
- Registros criados sem rede são referidos por `cli:<client_id>`; o servidor troca pelo id real.
- Fotos: reduzidas no telemóvel (≤1280 px JPEG), enviadas para `POST /api/arquivos`, lidas só pela mesma empresa.
- O GPS do check-in é avaliado no servidor contra o raio da loja; fora do raio só com motivo.
- Capacidade `campo: ['ver_equipa']` (supervisor, gestor, cliente) dá acesso ao trabalho da equipa;
  sem ela cada promotor vê e grava só em seu nome (acesso ligado à ficha do colaborador).
- `public/sw.js` deixa o ecrã abrir sem internet (a API nunca é guardada pelo service worker).

## Migração do Base44 sem perda nem duplicação

`npm run importar-base44` lê `seed/base44/*.json` (baixados só para leitura) e grava numa transação.
Cada registro de origem fica em `origem_externa` (JSON original completo + situação IMPORTADO,
REUTILIZADO ou NAO_IMPORTADO com o motivo). Correr de novo não duplica nada.

Importadores em `scripts/base44/`: `produtos.js`, `campo.js`, `ocorrencias.js` (uma aberta por loja+produto+tipo;
as repetidas entram como DUPLICADA arquivada) e `crm.js` (conta real Olive Oil → CRM, catálogo, QUERO, KubuKa).
Pedidos antigos sobem de estado pelo caminho válido (os triggers da base conferem cada passo) e não voltam a baixar stock.

## Fluxo QUERO → CRM → KubuKa → Principal

```
POST /api/quero/pedidos ─► crm.obterOuCriarCliente (telefone/NIF) ─► produto por código (desconhecido = recusa)
   ─► pedido + linhas ─► confirmar ─► kubuka.planearEntrega (saída por item, saldo nunca negativo)
   ─► entrega ─► crm.registrarInteracao ─► tf_vendas_quero (relatório)     tudo numa transação, idempotente por request_id
```

## Navegação por perfil

`src/modulos/acesso/navegacao.js` decide o menu, a barra inferior (telemóvel) e o início **só pelas permissões**:
`campo` (cria visitas, não vê a equipa) → `/campo`; `equipa` (capacidade `campo: ver_equipa`) → `/` com pendências e
equipa; `consulta` (ex.: administrador sem empresa) → qualidade dos dados. Um papel novo herda a navegação certa
apenas pelas permissões que receber.

## App nativa (Capacitor) e site com o mesmo código

Decisões permanentes D5–D8 (`docs/DECISOES-PERMANENTES.md`, conferidas por `npm run decisoes`).

```
site (Vercel)  : npm run build        → páginas + API (/api/*) + proxy (CORS só para a app)
app (Capacitor): npm run build:app    → out/ só com páginas estáticas → movel/ (cap sync android) → APK
```
- Páginas são `.jsx`; rotas da API são `.js`; endereços antigos só do site são `.web.jsx` (redirecionam).
- Registos abrem por parâmetro: `src/lib/rotas.js` (`rotaFicha`, `rotaEditar`, `rotaLista`) — nunca montar à mão.
- Sessão: o site usa cookie HttpOnly; a app pede o token no login (`X-TradeFlow-Cliente: app`) e envia
  `Authorization: Bearer`. É a mesma sessão no servidor (sair encerra as duas).
- CORS: só `https://localhost` (Android) e `capacitor://localhost` (iOS), mais `TF_ORIGENS_APP` se precisar.
- O código web nunca importa `@capacitor/*`; as dependências nativas vivem em `movel/package.json`.

## TypeScript estrito e Zod (decisão D14)

- `tsconfig.json` em `strict` com `noUncheckedIndexedAccess`; `npm run tipos` (também dentro de `verificar`).
- Proibido `any`; `unknown` só com o comentário `tipo-unknown: <motivo>` (ex.: dados de fora antes do Zod).
- Toda a entrada externa passa por Zod: nas rotas `.ts` usa-se `corpoValidado(ctx, Esquema)`
  (`src/nucleo/servidor/validar.ts`); erro → 422 com `erros` por campo, em português.
- Migração gradual e sem volta: `node scripts/migrar-ts.ts <ficheiro.js>` renomeia, corrige os imports e baixa
  a catraca `JS_RESTANTES` (o número de ficheiros JavaScript só pode descer). Depois tipa-se à mão.
- Imports relativos com a extensão real (`./http.ts`): o Node (≥ 22.18) corre TypeScript sem compilar,
  o que mantém os testes e scripts sem dependências extra.
- TypeScript 6 (JavaScript puro): a versão 7 não tem binário para Android/Termux.
