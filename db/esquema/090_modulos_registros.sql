-- =====================================================================================
-- Ligação dos módulos CRM, KubuKa e QUERO ao motor de registros do TradeFlow.
--
-- O motor guarda em cada registro: versao, arquivado, criado_em/por, atualizado_em/por
-- (histórico de versões, controlo de edição simultânea, arquivar em vez de apagar).
-- Acrescentam-se essas colunas às tabelas que ainda não as tinham. Nenhuma coluna é removida
-- nem renomeada; as tabelas só de acréscimo (movimentos, interações) continuam protegidas
-- pelos seus triggers — as colunas novas só servem para o motor as ler e criar.
-- =====================================================================================

-- CRM ---------------------------------------------------------------------------------
ALTER TABLE crm_condicoes_pagamento ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE crm_condicoes_pagamento ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE crm_condicoes_pagamento ADD COLUMN atualizado_em TEXT;
ALTER TABLE crm_condicoes_pagamento ADD COLUMN atualizado_por TEXT;
ALTER TABLE crm_condicoes_pagamento ADD COLUMN observacoes TEXT;

ALTER TABLE crm_interacoes ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE crm_interacoes ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE crm_interacoes ADD COLUMN criado_em TEXT;
ALTER TABLE crm_interacoes ADD COLUMN criado_por TEXT;
ALTER TABLE crm_interacoes ADD COLUMN atualizado_em TEXT;
ALTER TABLE crm_interacoes ADD COLUMN atualizado_por TEXT;

-- O código do cliente (ex.: OLV-000109) também identifica o cliente sem ambiguidade (único por empresa).
-- Um CHECK não se altera em SQLite: a tabela é recriada com a mesma estrutura + essa regra.
-- (Este ficheiro corre uma única vez, antes de o módulo CRM gravar qualquer cliente.)
-- Triggers de outras tabelas que leem crm_clientes saem antes e voltam iguais no fim.
DROP TRIGGER IF EXISTS quero_pedido_mesma_empresa;
CREATE TABLE crm_clientes_novo (
  id              TEXT PRIMARY KEY,
  empresa_id      TEXT NOT NULL REFERENCES empresas (id),
  codigo          TEXT,
  nome            TEXT NOT NULL,
  tipo            TEXT CHECK (tipo IN ('CONSUMIDOR', 'PDV', 'LOJA', 'SALAO_BELEZA', 'CANTINA', 'SUPERMERCADO', 'GROSSISTA', 'DISTRIBUIDOR', 'REVENDEDOR', 'HORECA', 'OUTRO')),
  nif             TEXT,
  telefone        TEXT,
  whatsapp        TEXT,
  instagram       TEXT,
  email           TEXT,
  endereco        TEXT, bairro TEXT, municipio TEXT, provincia TEXT, endereco_referencia TEXT,
  latitude        REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude       REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  loja_id         TEXT REFERENCES lojas (id),
  vendedor_id     TEXT REFERENCES colaboradores (id),
  status          TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'PROSPECT', 'EM_NEGOCIACAO', 'INATIVO', 'BLOQUEADO')),
  origem          TEXT NOT NULL CHECK (origem IN ('CRM', 'QUERO', 'KUBUKA', 'TRADEFLOW', 'IMPORTACAO')),
  observacoes     TEXT,
  telefone_norm   TEXT GENERATED ALWAYS AS (
    CASE
      WHEN telefone IS NULL OR trim(telefone) = '' THEN NULL
      WHEN length(replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', '')) = 9
       AND substr(replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', ''), 1, 1) = '9'
        THEN '244' || replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', '')
      WHEN substr(replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', ''), 1, 5) = '00244'
        THEN substr(replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', ''), 3)
      ELSE replace(replace(replace(replace(replace(replace(telefone, ' ', ''), '+', ''), '-', ''), '(', ''), ')', ''), '.', '')
    END
  ) STORED,
  nif_norm        TEXT GENERATED ALWAYS AS (
    CASE WHEN nif IS NULL OR trim(nif) = '' THEN NULL ELSE upper(replace(replace(replace(nif, ' ', ''), '-', ''), '.', '')) END
  ) STORED,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (telefone IS NOT NULL OR nif IS NOT NULL OR loja_id IS NOT NULL OR email IS NOT NULL OR codigo IS NOT NULL)
);
INSERT INTO crm_clientes_novo (id, empresa_id, codigo, nome, tipo, nif, telefone, whatsapp, instagram, email, endereco, bairro, municipio, provincia,
  endereco_referencia, latitude, longitude, loja_id, vendedor_id, status, origem, observacoes, versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por)
SELECT id, empresa_id, codigo, nome, tipo, nif, telefone, whatsapp, instagram, email, endereco, bairro, municipio, provincia,
  endereco_referencia, latitude, longitude, loja_id, vendedor_id, status, origem, observacoes, versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por
FROM crm_clientes;
DROP TABLE crm_clientes;
ALTER TABLE crm_clientes_novo RENAME TO crm_clientes;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_telefone ON crm_clientes (empresa_id, telefone_norm) WHERE telefone_norm IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_nif      ON crm_clientes (empresa_id, nif_norm)      WHERE nif_norm IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_loja     ON crm_clientes (loja_id)                   WHERE loja_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_codigo   ON crm_clientes (empresa_id, upper(codigo)) WHERE codigo IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_email    ON crm_clientes (empresa_id, lower(email))  WHERE email IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS crm_clientes_loja_mesma_empresa BEFORE INSERT ON crm_clientes
WHEN NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'A loja pertence a outra empresa.'); END;
CREATE TRIGGER IF NOT EXISTS crm_clientes_loja_mesma_empresa_upd BEFORE UPDATE OF loja_id ON crm_clientes
WHEN NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'A loja pertence a outra empresa.'); END;
CREATE TRIGGER IF NOT EXISTS quero_pedido_mesma_empresa BEFORE INSERT ON quero_pedidos
WHEN (SELECT empresa_id FROM crm_clientes WHERE id = NEW.cliente_id) IS NOT NEW.empresa_id
  OR (NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id)
BEGIN SELECT RAISE(ABORT, 'Cliente ou loja de outra empresa.'); END;

-- KUBUKA ------------------------------------------------------------------------------
ALTER TABLE kubuka_locais_stock ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE kubuka_locais_stock ADD COLUMN atualizado_em TEXT;
ALTER TABLE kubuka_locais_stock ADD COLUMN atualizado_por TEXT;

ALTER TABLE kubuka_movimentos_stock ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE kubuka_movimentos_stock ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado = 0);  -- um movimento nunca se arquiva
ALTER TABLE kubuka_movimentos_stock ADD COLUMN criado_em TEXT;
ALTER TABLE kubuka_movimentos_stock ADD COLUMN criado_por TEXT;
ALTER TABLE kubuka_movimentos_stock ADD COLUMN atualizado_em TEXT;
ALTER TABLE kubuka_movimentos_stock ADD COLUMN atualizado_por TEXT;

ALTER TABLE kubuka_entregas ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));

ALTER TABLE kubuka_entrega_itens ADD COLUMN empresa_id TEXT REFERENCES empresas (id);
ALTER TABLE kubuka_entrega_itens ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE kubuka_entrega_itens ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE kubuka_entrega_itens ADD COLUMN criado_em TEXT;
ALTER TABLE kubuka_entrega_itens ADD COLUMN criado_por TEXT;
ALTER TABLE kubuka_entrega_itens ADD COLUMN atualizado_em TEXT;
ALTER TABLE kubuka_entrega_itens ADD COLUMN atualizado_por TEXT;

-- QUERO -------------------------------------------------------------------------------
ALTER TABLE quero_demandas ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE quero_ofertas  ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE quero_pedidos  ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
-- Pedidos vindos do CRM antigo (vendedores): número de origem e valores faturados guardados como vieram.
ALTER TABLE quero_pedidos  ADD COLUMN numero_origem TEXT;

ALTER TABLE quero_pedido_itens ADD COLUMN empresa_id TEXT REFERENCES empresas (id);
ALTER TABLE quero_pedido_itens ADD COLUMN versao INTEGER NOT NULL DEFAULT 1;
ALTER TABLE quero_pedido_itens ADD COLUMN arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1));
ALTER TABLE quero_pedido_itens ADD COLUMN criado_em TEXT;
ALTER TABLE quero_pedido_itens ADD COLUMN criado_por TEXT;
ALTER TABLE quero_pedido_itens ADD COLUMN atualizado_em TEXT;
ALTER TABLE quero_pedido_itens ADD COLUMN atualizado_por TEXT;
