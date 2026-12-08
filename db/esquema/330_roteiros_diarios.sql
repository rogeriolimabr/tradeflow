-- Módulo CAMPO · roteiro diário (T14d): lojas de um colaborador num dia (RoteiroDiario do Base44).
CREATE TABLE IF NOT EXISTS roteiros_diarios (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id    TEXT NOT NULL REFERENCES colaboradores (id),
  data              TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  lojas_ids         TEXT NOT NULL DEFAULT '[]',
  total_lojas       INTEGER NOT NULL DEFAULT 0 CHECK (total_lojas >= 0),
  lojas_visitadas   INTEGER NOT NULL DEFAULT 0 CHECK (lojas_visitadas >= 0),
  status            TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','em_andamento','concluido')),
  observacoes       TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_roteiros_diarios_dia ON roteiros_diarios (empresa_id, colaborador_id, data) WHERE arquivado = 0;
