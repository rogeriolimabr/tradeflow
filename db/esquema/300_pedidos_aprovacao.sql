-- QUERO · pedidos (T52b): fluxo de aprovação como no pedidoOlive do Base44 — RASCUNHO → ENVIADO → APROVADO/REJEITADO,
-- e só depois CONFIRMADO. Um CHECK não se altera em SQLite: a tabela é recriada com a mesma estrutura + os estados novos
-- + aprovado_por/aprovado_em. (Corre uma única vez, antes da primeira carga de dados de produção.)
-- Triggers e vistas que leem quero_pedidos saem antes e voltam iguais no fim (com as transições novas).
DROP VIEW IF EXISTS tf_vendas_quero;
DROP VIEW IF EXISTS quero_pedidos_totais;
DROP TRIGGER IF EXISTS quero_pedido_mesma_empresa;
DROP TRIGGER IF EXISTS quero_pedido_sem_apagar;
DROP TRIGGER IF EXISTS quero_pedido_confirmar;
DROP TRIGGER IF EXISTS quero_pedido_transicoes;
DROP TRIGGER IF EXISTS quero_item_produto_da_empresa;
DROP TRIGGER IF EXISTS quero_item_bloqueado_ins;
DROP TRIGGER IF EXISTS quero_item_bloqueado_upd;
DROP TRIGGER IF EXISTS quero_item_bloqueado_del;

CREATE TABLE quero_pedidos_novo (
  id               TEXT PRIMARY KEY,
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),
  numero           TEXT NOT NULL,
  cliente_id       TEXT NOT NULL REFERENCES crm_clientes (id),
  loja_id          TEXT REFERENCES lojas (id),
  vendedor_id      TEXT REFERENCES colaboradores (id),
  demanda_id       TEXT REFERENCES quero_demandas (id),
  oferta_id        TEXT UNIQUE REFERENCES quero_ofertas (id),
  canal            TEXT NOT NULL CHECK (canal IN ('APP', 'WHATSAPP', 'INSTAGRAM', 'TELEFONE', 'LOJA', 'VENDEDOR')),
  status           TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO', 'ENVIADO', 'APROVADO', 'REJEITADO', 'CONFIRMADO', 'EM_ENTREGA', 'ENTREGUE', 'PARCIAL', 'CANCELADO')),
  modalidade_pagamento TEXT CHECK (modalidade_pagamento IN ('A_VISTA', 'CREDITO')),
  endereco_entrega TEXT,
  observacoes      TEXT,
  motivo_cancelamento TEXT,
  request_id       TEXT NOT NULL,
  confirmado_em    TEXT, cancelado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  numero_origem TEXT,
  aprovado_por TEXT, aprovado_em TEXT,
  CHECK (status NOT IN ('CANCELADO', 'REJEITADO') OR motivo_cancelamento IS NOT NULL),
  CHECK (status <> 'APROVADO' OR aprovado_em IS NOT NULL),
  CHECK (status IN ('RASCUNHO', 'ENVIADO', 'APROVADO', 'REJEITADO', 'CANCELADO') OR confirmado_em IS NOT NULL)
);
INSERT INTO quero_pedidos_novo (id, empresa_id, numero, cliente_id, loja_id, vendedor_id, demanda_id, oferta_id, canal, status, modalidade_pagamento,
  endereco_entrega, observacoes, motivo_cancelamento, request_id, confirmado_em, cancelado_em, versao, criado_em, criado_por, atualizado_em, atualizado_por, arquivado, numero_origem)
SELECT id, empresa_id, numero, cliente_id, loja_id, vendedor_id, demanda_id, oferta_id, canal, status, modalidade_pagamento,
  endereco_entrega, observacoes, motivo_cancelamento, request_id, confirmado_em, cancelado_em, versao, criado_em, criado_por, atualizado_em, atualizado_por, arquivado, numero_origem
FROM quero_pedidos;
DROP TABLE quero_pedidos;
ALTER TABLE quero_pedidos_novo RENAME TO quero_pedidos;
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pedidos_numero  ON quero_pedidos (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pedidos_request ON quero_pedidos (empresa_id, request_id);
CREATE INDEX IF NOT EXISTS ix_quero_pedidos_cliente ON quero_pedidos (cliente_id, criado_em);

CREATE TRIGGER IF NOT EXISTS quero_pedido_mesma_empresa BEFORE INSERT ON quero_pedidos
WHEN (SELECT empresa_id FROM crm_clientes WHERE id = NEW.cliente_id) IS NOT NEW.empresa_id
  OR (NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id)
BEGIN SELECT RAISE(ABORT, 'Cliente ou loja de outra empresa.'); END;
CREATE TRIGGER IF NOT EXISTS quero_pedido_sem_apagar BEFORE DELETE ON quero_pedidos
BEGIN SELECT RAISE(ABORT, 'Pedidos não se apagam: cancele com motivo.'); END;

CREATE TRIGGER IF NOT EXISTS quero_item_produto_da_empresa BEFORE INSERT ON quero_pedido_itens
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT (SELECT empresa_id FROM quero_pedidos WHERE id = NEW.pedido_id)
  OR (SELECT status FROM produtos WHERE id = NEW.produto_id) <> 'ATIVO'
BEGIN SELECT RAISE(ABORT, 'Produto inexistente, inativo ou de outra empresa.'); END;
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_ins BEFORE INSERT ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = NEW.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_upd BEFORE UPDATE ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = OLD.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_del BEFORE DELETE ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = OLD.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;

-- Confirmar (de rascunho ou de aprovado) exige itens completos.
CREATE TRIGGER IF NOT EXISTS quero_pedido_confirmar BEFORE UPDATE OF status ON quero_pedidos
WHEN OLD.status IN ('RASCUNHO', 'APROVADO') AND NEW.status = 'CONFIRMADO'
 AND (NOT EXISTS (SELECT 1 FROM quero_pedido_itens WHERE pedido_id = NEW.id)
      OR EXISTS (SELECT 1 FROM quero_pedido_itens WHERE pedido_id = NEW.id AND (quantidade IS NULL OR preco_unitario_kz IS NULL)))
BEGIN SELECT RAISE(ABORT, 'Não é possível confirmar: há itens sem quantidade ou sem preço.'); END;

-- Transições permitidas (nada volta atrás em silêncio).
CREATE TRIGGER IF NOT EXISTS quero_pedido_transicoes BEFORE UPDATE OF status ON quero_pedidos
WHEN NEW.status <> OLD.status AND NOT (
     (OLD.status = 'RASCUNHO'   AND NEW.status IN ('ENVIADO', 'CONFIRMADO', 'CANCELADO'))
  OR (OLD.status = 'ENVIADO'    AND NEW.status IN ('APROVADO', 'REJEITADO', 'CANCELADO'))
  OR (OLD.status = 'APROVADO'   AND NEW.status IN ('CONFIRMADO', 'REJEITADO', 'CANCELADO'))
  OR (OLD.status = 'CONFIRMADO' AND NEW.status IN ('EM_ENTREGA', 'CANCELADO'))
  OR (OLD.status = 'EM_ENTREGA' AND NEW.status IN ('ENTREGUE', 'PARCIAL', 'CONFIRMADO'))
  OR (OLD.status = 'PARCIAL'    AND NEW.status IN ('EM_ENTREGA', 'ENTREGUE')))
BEGIN SELECT RAISE(ABORT, 'Mudança de estado do pedido não permitida.'); END;

CREATE VIEW IF NOT EXISTS quero_pedidos_totais AS
SELECT
  p.id AS pedido_id, p.empresa_id, p.cliente_id, p.status,
  COUNT(i.id) AS linhas,
  CASE WHEN COUNT(i.id) = 0 OR SUM(i.quantidade IS NULL OR i.preco_unitario_kz IS NULL) > 0 THEN NULL
       ELSE ROUND(SUM(i.quantidade * i.preco_unitario_kz - coalesce(i.desconto_kz, 0)), 2) END AS total_kz
FROM quero_pedidos p
LEFT JOIN quero_pedido_itens i ON i.pedido_id = p.id
GROUP BY p.id;

CREATE VIEW IF NOT EXISTS tf_vendas_quero AS
SELECT
  p.empresa_id, p.loja_id,
  substr(p.confirmado_em, 1, 10) AS dia,
  COUNT(*)                        AS pedidos,
  SUM(p.status = 'ENTREGUE')      AS pedidos_entregues,
  SUM(t.total_kz)                 AS valor_kz
FROM quero_pedidos p
JOIN quero_pedidos_totais t ON t.pedido_id = p.id
WHERE p.status IN ('CONFIRMADO', 'EM_ENTREGA', 'ENTREGUE', 'PARCIAL')
GROUP BY p.empresa_id, p.loja_id, substr(p.confirmado_em, 1, 10);
