-- Módulo CAMPO · materiais da ação (T17e): réplica de Acao.materiais do Base44 (local fixo e GPS). Kz inteiros.
CREATE TABLE IF NOT EXISTS materiais_acao (
  id             TEXT PRIMARY KEY,
  empresa_id     TEXT NOT NULL REFERENCES empresas (id),
  acao_id        TEXT NOT NULL REFERENCES acoes_campo (id),
  item           TEXT NOT NULL,
  qtd_necessaria INTEGER NOT NULL DEFAULT 0 CHECK (qtd_necessaria >= 0),
  qtd_disponivel INTEGER NOT NULL DEFAULT 0 CHECK (qtd_disponivel >= 0),
  custo_unitario INTEGER NOT NULL DEFAULT 0 CHECK (custo_unitario >= 0),
  custo_total    INTEGER NOT NULL DEFAULT 0 CHECK (custo_total >= 0),
  fornecedor     TEXT,
  data_entrega_prevista TEXT CHECK (data_entrega_prevista IS NULL OR data_entrega_prevista GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  status         TEXT NOT NULL DEFAULT 'POR_ENCOMENDAR' CHECK (status IN ('POR_ENCOMENDAR', 'ENCOMENDADO', 'RECEBIDO', 'DISTRIBUIDO')),
  local_colocacao TEXT,
  gps_lat        REAL CHECK (gps_lat IS NULL OR (gps_lat >= -90 AND gps_lat <= 90)),
  gps_lng        REAL CHECK (gps_lng IS NULL OR (gps_lng >= -180 AND gps_lng <= 180)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_materiais_acao ON materiais_acao (empresa_id, acao_id);
