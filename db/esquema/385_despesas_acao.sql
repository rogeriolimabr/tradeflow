-- Módulo CAMPO · despesas da ação (T17b): réplica de DespesaAcao do Base44. Kz inteiros.
CREATE TABLE IF NOT EXISTS despesas_acao (
  id              TEXT PRIMARY KEY,
  empresa_id      TEXT NOT NULL REFERENCES empresas (id),
  acao_id         TEXT NOT NULL REFERENCES acoes_campo (id),
  categoria       TEXT NOT NULL DEFAULT 'outros',
  descricao_item  TEXT,
  valor_planejado INTEGER NOT NULL DEFAULT 0 CHECK (valor_planejado >= 0),
  valor_realizado INTEGER NOT NULL DEFAULT 0 CHECK (valor_realizado >= 0),
  data            TEXT CHECK (data IS NULL OR data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  comprovante_url TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_despesas_acao ON despesas_acao (empresa_id, acao_id);
