-- Módulo CAMPO · equipa da ação (T17d): réplica de Acao.equipa / TabEquipa.jsx do Base44. Kz inteiros.
CREATE TABLE IF NOT EXISTS equipa_acao (
  id             TEXT PRIMARY KEY,
  empresa_id     TEXT NOT NULL REFERENCES empresas (id),
  acao_id        TEXT NOT NULL REFERENCES acoes_campo (id),
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id),
  funcao         TEXT NOT NULL DEFAULT 'PROMOTOR',
  data_inicio    TEXT CHECK (data_inicio IS NULL OR data_inicio GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  data_fim       TEXT CHECK (data_fim IS NULL OR data_fim GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  custo_dia      INTEGER NOT NULL DEFAULT 0 CHECK (custo_dia >= 0),
  zona           TEXT,
  custo_total_previsto INTEGER NOT NULL DEFAULT 0 CHECK (custo_total_previsto >= 0),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_equipa_acao ON equipa_acao (empresa_id, acao_id);
