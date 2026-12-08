-- =====================================================================================
-- Módulo CAMPO · ações de campo (T17a): réplica de Acao do Base44 (campos centrais).
-- ROI é calculado pelo servidor. Valores em Kz inteiros.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS acoes_campo (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  nome              TEXT NOT NULL,
  tipo              TEXT NOT NULL DEFAULT 'trade' CHECK (tipo IN ('promocional', 'trade', 'sazonal', 'custom')),
  status            TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'planeamento', 'ativa', 'concluida', 'cancelada')),
  prioridade        TEXT NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('ALTA', 'MEDIA', 'BAIXA')),
  objetivo          TEXT,
  resultados_esperados TEXT,
  data_inicio       TEXT CHECK (data_inicio IS NULL OR data_inicio GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  data_fim          TEXT CHECK (data_fim IS NULL OR data_fim GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  responsavel_id    TEXT REFERENCES colaboradores (id),
  orcamento_total   INTEGER NOT NULL DEFAULT 0 CHECK (orcamento_total >= 0),
  custo_real_total  INTEGER NOT NULL DEFAULT 0 CHECK (custo_real_total >= 0),
  receita_gerada    INTEGER NOT NULL DEFAULT 0 CHECK (receita_gerada >= 0),
  roi               REAL NOT NULL DEFAULT 0,
  meta_cobertura    REAL NOT NULL DEFAULT 0 CHECK (meta_cobertura >= 0 AND meta_cobertura <= 100),
  percentagem_execucao REAL NOT NULL DEFAULT 0 CHECK (percentagem_execucao >= 0 AND percentagem_execucao <= 100),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_acoes_campo_estado ON acoes_campo (empresa_id, status);
