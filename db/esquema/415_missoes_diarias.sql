-- Módulo CAMPO · missão diária (T21): réplica de MissaoDiaria do Base44.
CREATE TABLE IF NOT EXISTS missoes_diarias (
  id             TEXT PRIMARY KEY,
  empresa_id     TEXT NOT NULL REFERENCES empresas (id),
  data           TEXT CHECK (data IS NULL OR data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  titulo         TEXT NOT NULL,
  descricao      TEXT,
  foco           TEXT,
  publico        TEXT NOT NULL DEFAULT 'TODOS' CHECK (publico IN ('TODOS', 'PROMOTOR', 'SUPERVISOR')),
  promotor_id    TEXT REFERENCES colaboradores (id),
  loja_nome      TEXT,
  exige_evidencia INTEGER NOT NULL DEFAULT 1 CHECK (exige_evidencia IN (0, 1)),
  evidencia_tipos TEXT NOT NULL DEFAULT '["FOTO"]',
  status         TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'EM_EXECUCAO', 'EVIDENCIA_ENVIADA', 'EM_VALIDACAO', 'CONCLUIDA', 'CORRECAO_SOLICITADA')),
  evidencia_url  TEXT,
  evidencia_tipo TEXT,
  evidencia_descricao TEXT,
  evidencia_gps  TEXT,
  evidencia_quantidade REAL CHECK (evidencia_quantidade IS NULL OR evidencia_quantidade >= 0),
  feedback_validador TEXT,
  validada_por   TEXT,
  data_validacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_missoes_diarias ON missoes_diarias (empresa_id, data, status);
