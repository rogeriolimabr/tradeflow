# QUERO — fluxo de um pedido sem duplicar nada

Esquema: `db/esquema/*.sql` (um ficheiro por módulo, aplicados por ordem).
Testes: `tests/esquema-sql.test.js` (rodam em `npm test`).

Tudo acontece **numa única transação** (`BEGIN IMMEDIATE … COMMIT`). Se qualquer passo falhar,
nada fica gravado: não há pedido sem baixa, nem baixa sem pedido.

```
QUERO recebe pedido (app / WhatsApp / Instagram / loja) com request_id
  │
  ├─0 idempotência ─ request_id já usado? → devolve o pedido existente e PÁRA
  ├─1 CRM ───────── cliente por telefone OU NIF ─ existe? REUTILIZA : cria (origem = QUERO)
  │                  telefone aponta para um cliente e NIF para outro? → PÁRA (conflito p/ humano)
  ├─2 Catálogo ──── cada linha: produto por SKU ou EAN ─ existe e ativo? REUTILIZA : PÁRA
  ├─3 QUERO ─────── cria pedido RASCUNHO + itens (quantidade/preço só dos dados recebidos)
  ├─4 QUERO ─────── CONFIRMADO ← a base recusa se faltar quantidade ou preço em qualquer linha
  ├─5 KubuKa ────── baixa de stock (SAIDA_VENDA) por linha ← recusa stock negativo e baixa dupla
  ├─6 KubuKa ────── cria entrega PLANEADA + itens (quantidade entregue = NULL até confirmar)
  ├─7 CRM ───────── interação "PEDIDO" no histórico do cliente ← nunca repetida
  ├─8 TradeFlow ─── nada a copiar: a vista tf_vendas_quero já mostra o pedido
  └─9 Auditoria + histórico de versões (pedido, itens, entrega, movimentos) com o mesmo request_id
```

## SQL de cada passo (parâmetros `:nome`)

```sql
BEGIN IMMEDIATE;

-- 0. Idempotência
INSERT INTO idempotencia (empresa_id, operacao, request_id) VALUES (:empresa, 'quero.pedido.criar', :request_id)
ON CONFLICT DO NOTHING;
-- changes() = 0  →  SELECT resultado_id FROM idempotencia WHERE ...;  ROLLBACK;  devolver esse pedido.

-- 1. Cliente: procurar pelas chaves normalizadas (a normalização é a mesma da coluna gerada)
SELECT id, telefone_norm, nif_norm FROM crm_clientes
 WHERE empresa_id = :empresa AND arquivado = 0
   AND (telefone_norm = :telefone_norm OR nif_norm = :nif_norm);
--   0 linhas → INSERT INTO crm_clientes (..., origem) VALUES (..., 'QUERO');
--   1 linha  → reutiliza o id (pode completar campos VAZIOS, nunca substituir os preenchidos)
--   2 linhas → ROLLBACK: telefone e NIF pertencem a clientes diferentes (fusão manual no CRM)
-- Rede de segurança: os índices ux_crm_clientes_telefone / _nif rejeitam qualquer duplicado.

-- 2. Produto por código (SKU ou EAN; o esquema garante que um código só identifica um produto)
SELECT id, preco_kz FROM produtos
 WHERE empresa_id = :empresa AND arquivado = 0 AND status = 'ATIVO'
   AND (upper(sku) = upper(:codigo) OR ean = :codigo);
--   0 linhas → ROLLBACK: "produto :codigo não cadastrado" (o QUERO nunca cria produto)

-- 3. Pedido e itens
INSERT INTO quero_pedidos (id, empresa_id, numero, cliente_id, loja_id, canal, request_id, criado_em, atualizado_em, ...)
VALUES (...);
INSERT INTO quero_pedido_itens (id, pedido_id, produto_id, quantidade, preco_unitario_kz, preco_origem)
VALUES (:item, :pedido, :produto, :quantidade_recebida, :preco, :origem);
--   preço: da oferta aceite (OFERTA), do catálogo (TABELA) ou combinado com o cliente (NEGOCIADO).
--   Sem nenhum dos três → preco_unitario_kz = NULL e o pedido fica em RASCUNHO.

-- 4. Confirmar (o trigger quero_pedido_confirmar recusa linhas incompletas)
UPDATE quero_pedidos SET status = 'CONFIRMADO', confirmado_em = :agora, versao = versao + 1 WHERE id = :pedido;

-- 5. Baixa de stock no armazém principal (ou no indicado)
INSERT INTO kubuka_movimentos_stock (id, empresa_id, produto_id, local_id, tipo, quantidade,
                                     origem_modulo, origem_tipo, origem_id, request_id)
SELECT :novo_id, :empresa, i.produto_id, :local, 'SAIDA_VENDA', i.quantidade,
       'QUERO', 'quero_pedido_itens', i.id, :request_id
  FROM quero_pedido_itens i WHERE i.pedido_id = :pedido;   -- (um id novo por linha, gerado pela aplicação)
--   saldo conhecido < quantidade → trigger kubuka_mov_sem_negativo aborta tudo
--   mesma linha baixada duas vezes → índice ux_kubuka_mov_origem aborta

-- 6. Entrega
INSERT INTO kubuka_entregas (id, empresa_id, numero, pedido_id, cliente_id, local_saida_id, endereco_entrega, ...)
VALUES (...);
INSERT INTO kubuka_entrega_itens (id, entrega_id, pedido_item_id, quantidade_prevista)
SELECT :novo_id, :entrega, i.id, i.quantidade FROM quero_pedido_itens i WHERE i.pedido_id = :pedido;

-- 7. Histórico do cliente no CRM
INSERT INTO crm_interacoes (id, empresa_id, cliente_id, tipo, origem_modulo, referencia_recurso, referencia_id, resumo, valor_kz, request_id)
SELECT :id, :empresa, :cliente, 'PEDIDO', 'QUERO', 'quero_pedidos', :pedido, 'Pedido ' || :numero, t.total_kz, :request_id
  FROM quero_pedidos_totais t WHERE t.pedido_id = :pedido
ON CONFLICT DO NOTHING;

-- 8. TradeFlow Principal: SELECT * FROM tf_vendas_quero  (sem cópia de dados)

-- 9. Auditoria e versões
INSERT INTO auditoria (id, usuario_id, usuario_nome, empresa_id, modulo, recurso, registro_id, acao, request_id) VALUES (...);
INSERT INTO historico_registros (id, recurso, registro_id, versao, dados, usuario_id, request_id) VALUES (...);
UPDATE idempotencia SET resultado_tipo = 'quero_pedidos', resultado_id = :pedido
 WHERE empresa_id = :empresa AND operacao = 'quero.pedido.criar' AND request_id = :request_id;

COMMIT;
```

## O que a base de dados garante sozinha (testado)

| Garantia | Como |
|---|---|
| Nenhum cliente duplicado | `telefone_norm` e `nif_norm` gerados + índices únicos por empresa; um cliente por loja |
| Nenhum produto duplicado | SKU e EAN únicos por empresa; um código não pode ser SKU de um e EAN de outro |
| Quantidade/preço nunca inventados | colunas aceitam NULL, nenhuma tem `DEFAULT 0`; confirmar exige valores reais |
| Stock nunca inventado | saldo calculado do livro de movimentos; sem contagem de abertura o saldo é NULL |
| Sem stock negativo nem baixa dupla | trigger de saldo + índice único por linha de origem |
| Pedido repetido não duplica | `request_id` único por empresa |
| Histórico nunca se apaga | triggers bloqueiam UPDATE/DELETE em auditoria, versões, movimentos e interações |
| Bidões sem quantidade | `unidades_por_embalagem` / `conteudo_litros` ficam NULL |
