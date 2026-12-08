-- =====================================================================================
-- Módulo ORGANIZAÇÃO · metas mensais (T19): réplica de MetaFinanceira do Base44.
-- Uma meta geral por mês (cliente_id vazio) e uma por cliente e mês (chave_unica = mes|cliente_id ou mes|GERAL).
-- =====================================================================================
CREATE TABLE IF NOT EXISTS metas_mensais (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  mes               TEXT NOT NULL CHECK (mes GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  cliente_id        TEXT REFERENCES empresas (id),
  cliente_nome      TEXT,
  meta_faturamento  INTEGER NOT NULL DEFAULT 0 CHECK (meta_faturamento >= 0),
  meta_vendas       INTEGER NOT NULL DEFAULT 0 CHECK (meta_vendas >= 0),
  meta_clientes     INTEGER NOT NULL DEFAULT 0 CHECK (meta_clientes >= 0),
  meta_contratos    INTEGER NOT NULL DEFAULT 0 CHECK (meta_contratos >= 0),
  meta_checks       INTEGER NOT NULL DEFAULT 0 CHECK (meta_checks >= 0),
  observacao        TEXT,
  chave_unica       TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_metas_mensais_chave ON metas_mensais (empresa_id, chave_unica) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_metas_mensais_mes ON metas_mensais (empresa_id, mes);
