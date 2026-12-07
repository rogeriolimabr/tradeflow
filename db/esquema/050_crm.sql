-- =====================================================================================
-- Módulo CRM · clientes, oportunidades, condições de pagamento e histórico de relacionamento
--
-- UM cliente = UMA linha. O QUERO, o KubuKa e o TradeFlow apontam para esta tabela.
-- Anti-duplicação garantida pela BASE DE DADOS:
--   * telefone normalizado único por empresa   (923 000 111 = +244923000111 = 00244 923-000-111)
--   * NIF normalizado único por empresa
--   * um cliente por loja do TradeFlow (se o cliente é um PDV, liga-se à loja em vez de a copiar)
-- =====================================================================================

CREATE TABLE IF NOT EXISTS crm_clientes (
  id              TEXT PRIMARY KEY,
  empresa_id      TEXT NOT NULL REFERENCES empresas (id),
  codigo          TEXT,                                -- código CRM (Cliente.codigo no Base44)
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
  loja_id         TEXT REFERENCES lojas (id),          -- cliente que é um PDV do TradeFlow
  vendedor_id     TEXT REFERENCES colaboradores (id),
  status          TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'PROSPECT', 'EM_NEGOCIACAO', 'INATIVO', 'BLOQUEADO')),
  origem          TEXT NOT NULL CHECK (origem IN ('CRM', 'QUERO', 'KUBUKA', 'TRADEFLOW', 'IMPORTACAO')),
  observacoes     TEXT,
  -- Chaves de deduplicação calculadas pela base de dados (ninguém as escreve à mão).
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
  CHECK (telefone IS NOT NULL OR nif IS NOT NULL OR loja_id IS NOT NULL OR email IS NOT NULL)  -- sem identificador não há como evitar duplicado
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_telefone ON crm_clientes (empresa_id, telefone_norm) WHERE telefone_norm IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_nif      ON crm_clientes (empresa_id, nif_norm)      WHERE nif_norm IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_loja     ON crm_clientes (loja_id)                   WHERE loja_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_codigo   ON crm_clientes (empresa_id, upper(codigo)) WHERE codigo IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_clientes_email    ON crm_clientes (empresa_id, lower(email))  WHERE email IS NOT NULL;
-- A loja ligada tem de ser da mesma empresa.
CREATE TRIGGER IF NOT EXISTS crm_clientes_loja_mesma_empresa BEFORE INSERT ON crm_clientes
WHEN NEW.loja_id IS NOT NULL AND (SELECT empresa_id FROM lojas WHERE id = NEW.loja_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'A loja pertence a outra empresa.'); END;

-- Condição de pagamento vigente por cliente (uma ativa de cada vez).
CREATE TABLE IF NOT EXISTS crm_condicoes_pagamento (
  id             TEXT PRIMARY KEY,
  empresa_id     TEXT NOT NULL REFERENCES empresas (id),
  cliente_id     TEXT NOT NULL REFERENCES crm_clientes (id),
  modalidade     TEXT NOT NULL CHECK (modalidade IN ('A_VISTA_APENAS', 'CREDITO_PERMITIDO')),
  prazo_dias     INTEGER CHECK (prazo_dias IS NULL OR prazo_dias > 0),
  limite_credito REAL CHECK (limite_credito IS NULL OR limite_credito >= 0),   -- NULL = não definido (não é zero)
  ativo          INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  aprovado_por   TEXT, aprovado_em TEXT,
  criado_em TEXT NOT NULL, criado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_condicao_ativa ON crm_condicoes_pagamento (cliente_id) WHERE ativo = 1;

CREATE TABLE IF NOT EXISTS crm_oportunidades (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  cliente_id        TEXT NOT NULL REFERENCES crm_clientes (id),
  responsavel_id    TEXT REFERENCES colaboradores (id),
  titulo            TEXT NOT NULL,
  etapa             TEXT NOT NULL DEFAULT 'PROSPECCAO' CHECK (etapa IN ('PROSPECCAO', 'QUALIFICACAO', 'PROPOSTA', 'NEGOCIACAO', 'GANHA', 'PERDIDA')),
  valor_estimado_kz REAL CHECK (valor_estimado_kz IS NULL OR valor_estimado_kz >= 0),
  probabilidade     INTEGER CHECK (probabilidade IS NULL OR probabilidade BETWEEN 0 AND 100),
  proxima_acao      TEXT, proxima_data TEXT, motivo_perda TEXT, origem TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);

-- Histórico de relacionamento: tudo o que aconteceu com o cliente, venha de que módulo vier.
-- Só se acrescenta. O mesmo evento de origem nunca é registado duas vezes.
CREATE TABLE IF NOT EXISTS crm_interacoes (
  id                 TEXT PRIMARY KEY,
  empresa_id         TEXT NOT NULL REFERENCES empresas (id),
  cliente_id         TEXT NOT NULL REFERENCES crm_clientes (id),
  tipo               TEXT NOT NULL CHECK (tipo IN ('PEDIDO', 'PEDIDO_CANCELADO', 'ENTREGA', 'ENTREGA_RECUSADA', 'PAGAMENTO', 'CHAMADA', 'WHATSAPP', 'VISITA', 'PROPOSTA', 'FOLLOWUP', 'NOTA')),
  origem_modulo      TEXT NOT NULL CHECK (origem_modulo IN ('CRM', 'QUERO', 'KUBUKA', 'TRADEFLOW')),
  referencia_recurso TEXT,
  referencia_id      TEXT,
  resumo             TEXT NOT NULL,
  valor_kz           REAL,                              -- só quando o evento tem valor conhecido
  em                 TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  usuario_id         TEXT,
  request_id         TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_interacoes_evento ON crm_interacoes (origem_modulo, referencia_recurso, referencia_id, tipo) WHERE referencia_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_crm_interacoes_cliente ON crm_interacoes (cliente_id, em);
CREATE TRIGGER IF NOT EXISTS crm_interacoes_imutavel_upd BEFORE UPDATE ON crm_interacoes
BEGIN SELECT RAISE(ABORT, 'O histórico do cliente é imutável.'); END;
CREATE TRIGGER IF NOT EXISTS crm_interacoes_imutavel_del BEFORE DELETE ON crm_interacoes
BEGIN SELECT RAISE(ABORT, 'O histórico do cliente é imutável.'); END;
