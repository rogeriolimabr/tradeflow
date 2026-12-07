-- =====================================================================================
-- Módulo QUERO (@quer_oapp) · demandas (leilão inverso), ofertas, pedidos e itens
--
-- O QUERO NÃO tem cadastro próprio de clientes nem de produtos:
--   cliente  -> crm_clientes  (reutilizado por telefone/NIF; só é criado se não existir)
--   produto  -> produtos      (reutilizado por SKU/EAN; o QUERO nunca cria produto)
--   stock    -> kubuka_movimentos_stock
--   entrega  -> kubuka_entregas
-- Quantidade e preço: NUNCA inventados. Podem estar NULL num rascunho;
-- a base de dados recusa confirmar um pedido com quantidade ou preço em falta.
-- =====================================================================================

-- Comprador publica o que quer; vendedores (empresas) respondem com ofertas.
CREATE TABLE IF NOT EXISTS quero_demandas (
  id               TEXT PRIMARY KEY,
  cliente_id       TEXT NOT NULL REFERENCES crm_clientes (id),
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),     -- empresa onde o cliente está registado
  produto_id       TEXT REFERENCES produtos (id),              -- se o comprador escolheu do catálogo
  descricao        TEXT NOT NULL,
  quantidade       REAL CHECK (quantidade IS NULL OR quantidade > 0),          -- NULL = "a combinar"
  preco_maximo_kz  REAL CHECK (preco_maximo_kz IS NULL OR preco_maximo_kz >= 0),
  condicao         TEXT CHECK (condicao IN ('NOVO', 'USADO', 'INDIFERENTE')),
  municipio        TEXT, provincia TEXT,
  latitude         REAL, longitude REAL,
  status           TEXT NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA', 'EM_NEGOCIACAO', 'ACEITE', 'EXPIRADA', 'CANCELADA')),
  expira_em        TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_quero_demandas_abertas ON quero_demandas (status, provincia, municipio);

CREATE TABLE IF NOT EXISTS quero_ofertas (
  id                   TEXT PRIMARY KEY,
  demanda_id           TEXT NOT NULL REFERENCES quero_demandas (id),
  empresa_id           TEXT NOT NULL REFERENCES empresas (id),  -- vendedor
  produto_id           TEXT NOT NULL REFERENCES produtos (id),
  preco_unitario_kz    REAL NOT NULL CHECK (preco_unitario_kz >= 0),            -- uma oferta sem preço não existe
  quantidade_disponivel REAL CHECK (quantidade_disponivel IS NULL OR quantidade_disponivel > 0),
  prazo_entrega_horas  INTEGER CHECK (prazo_entrega_horas IS NULL OR prazo_entrega_horas > 0),
  observacoes          TEXT,
  status               TEXT NOT NULL DEFAULT 'ENVIADA' CHECK (status IN ('ENVIADA', 'ACEITE', 'RECUSADA', 'RETIRADA', 'EXPIRADA')),
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
-- Uma oferta ativa por vendedor e demanda; uma única oferta aceite por demanda.
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_oferta_ativa  ON quero_ofertas (demanda_id, empresa_id) WHERE status IN ('ENVIADA', 'ACEITE');
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_oferta_aceite ON quero_ofertas (demanda_id) WHERE status = 'ACEITE';
CREATE TRIGGER IF NOT EXISTS quero_oferta_produto_do_vendedor BEFORE INSERT ON quero_ofertas
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'O produto da oferta tem de ser do catálogo do vendedor.'); END;

CREATE TABLE IF NOT EXISTS quero_pedidos (
  id               TEXT PRIMARY KEY,
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),       -- quem vende
  numero           TEXT NOT NULL,
  cliente_id       TEXT NOT NULL REFERENCES crm_clientes (id),   -- SEMPRE um cliente do CRM
  loja_id          TEXT REFERENCES lojas (id),                   -- PDV de origem (liga ao TradeFlow Principal)
  vendedor_id      TEXT REFERENCES colaboradores (id),
  demanda_id       TEXT REFERENCES quero_demandas (id),
  oferta_id        TEXT UNIQUE REFERENCES quero_ofertas (id),    -- uma oferta gera no máximo um pedido
  canal            TEXT NOT NULL CHECK (canal IN ('APP', 'WHATSAPP', 'INSTAGRAM', 'TELEFONE', 'LOJA', 'VENDEDOR')),
  status           TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO', 'CONFIRMADO', 'EM_ENTREGA', 'ENTREGUE', 'PARCIAL', 'CANCELADO')),
  modalidade_pagamento TEXT CHECK (modalidade_pagamento IN ('A_VISTA', 'CREDITO')),
  endereco_entrega TEXT,
  observacoes      TEXT,
  motivo_cancelamento TEXT,
  request_id       TEXT NOT NULL,                                -- idempotência (mesmo envio = mesmo pedido)
  confirmado_em    TEXT, cancelado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (status <> 'CANCELADO' OR motivo_cancelamento IS NOT NULL),
  CHECK (status = 'RASCUNHO' OR status = 'CANCELADO' OR confirmado_em IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pedidos_numero  ON quero_pedidos (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pedidos_request ON quero_pedidos (empresa_id, request_id);
CREATE INDEX IF NOT EXISTS ix_quero_pedidos_cliente ON quero_pedidos (cliente_id, criado_em);

CREATE TRIGGER IF NOT EXISTS quero_pedido_mesma_empresa BEFORE INSERT ON quero_pedidos
WHEN (SELECT empresa_id FROM crm_clientes WHERE id = NEW.cliente_id) IS NOT NEW.empresa_id
  OR (NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id)
BEGIN SELECT RAISE(ABORT, 'Cliente ou loja de outra empresa.'); END;

CREATE TRIGGER IF NOT EXISTS quero_pedido_sem_apagar BEFORE DELETE ON quero_pedidos
BEGIN SELECT RAISE(ABORT, 'Pedidos não se apagam: cancele com motivo.'); END;

CREATE TABLE IF NOT EXISTS quero_pedido_itens (
  id                TEXT PRIMARY KEY,
  pedido_id         TEXT NOT NULL REFERENCES quero_pedidos (id),
  produto_id        TEXT NOT NULL REFERENCES produtos (id),
  quantidade        REAL CHECK (quantidade IS NULL OR quantidade > 0),          -- NULL só em rascunho
  preco_unitario_kz REAL CHECK (preco_unitario_kz IS NULL OR preco_unitario_kz >= 0),
  -- De onde veio o preço (para nunca haver preço "inventado"):
  preco_origem      TEXT CHECK (preco_origem IN ('TABELA', 'OFERTA', 'NEGOCIADO')),
  desconto_kz       REAL CHECK (desconto_kz IS NULL OR desconto_kz >= 0),
  UNIQUE (pedido_id, produto_id),                                               -- sem linhas repetidas
  CHECK ((preco_unitario_kz IS NULL) = (preco_origem IS NULL))
);

CREATE TRIGGER IF NOT EXISTS quero_item_produto_da_empresa BEFORE INSERT ON quero_pedido_itens
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT (SELECT empresa_id FROM quero_pedidos WHERE id = NEW.pedido_id)
  OR (SELECT status FROM produtos WHERE id = NEW.produto_id) <> 'ATIVO'
BEGIN SELECT RAISE(ABORT, 'Produto inexistente, inativo ou de outra empresa.'); END;

-- Itens só mudam enquanto o pedido é rascunho.
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_ins BEFORE INSERT ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = NEW.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_upd BEFORE UPDATE ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = OLD.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;
CREATE TRIGGER IF NOT EXISTS quero_item_bloqueado_del BEFORE DELETE ON quero_pedido_itens
WHEN (SELECT status FROM quero_pedidos WHERE id = OLD.pedido_id) <> 'RASCUNHO'
BEGIN SELECT RAISE(ABORT, 'Pedido já confirmado: itens bloqueados.'); END;

-- Confirmar exige itens completos: quantidade e preço reais em todas as linhas.
CREATE TRIGGER IF NOT EXISTS quero_pedido_confirmar BEFORE UPDATE OF status ON quero_pedidos
WHEN OLD.status = 'RASCUNHO' AND NEW.status = 'CONFIRMADO'
 AND (NOT EXISTS (SELECT 1 FROM quero_pedido_itens WHERE pedido_id = NEW.id)
      OR EXISTS (SELECT 1 FROM quero_pedido_itens WHERE pedido_id = NEW.id AND (quantidade IS NULL OR preco_unitario_kz IS NULL)))
BEGIN SELECT RAISE(ABORT, 'Não é possível confirmar: há itens sem quantidade ou sem preço.'); END;

-- Transições permitidas (nada volta atrás em silêncio).
CREATE TRIGGER IF NOT EXISTS quero_pedido_transicoes BEFORE UPDATE OF status ON quero_pedidos
WHEN NEW.status <> OLD.status AND NOT (
     (OLD.status = 'RASCUNHO'   AND NEW.status IN ('CONFIRMADO', 'CANCELADO'))
  OR (OLD.status = 'CONFIRMADO' AND NEW.status IN ('EM_ENTREGA', 'CANCELADO'))
  OR (OLD.status = 'EM_ENTREGA' AND NEW.status IN ('ENTREGUE', 'PARCIAL', 'CONFIRMADO'))
  OR (OLD.status = 'PARCIAL'    AND NEW.status IN ('EM_ENTREGA', 'ENTREGUE')))
BEGIN SELECT RAISE(ABORT, 'Mudança de estado do pedido não permitida.'); END;

-- Total calculado (nunca guardado): NULL enquanto houver linha sem quantidade ou preço.
CREATE VIEW IF NOT EXISTS quero_pedidos_totais AS
SELECT
  p.id AS pedido_id, p.empresa_id, p.cliente_id, p.status,
  COUNT(i.id) AS linhas,
  CASE WHEN COUNT(i.id) = 0 OR SUM(i.quantidade IS NULL OR i.preco_unitario_kz IS NULL) > 0 THEN NULL
       ELSE ROUND(SUM(i.quantidade * i.preco_unitario_kz - coalesce(i.desconto_kz, 0)), 2) END AS total_kz
FROM quero_pedidos p
LEFT JOIN quero_pedido_itens i ON i.pedido_id = p.id
GROUP BY p.id;

-- TradeFlow Principal lê as vendas do QUERO daqui (sem copiar dados): por empresa, loja e dia.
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
