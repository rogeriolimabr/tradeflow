-- QUERO · metas comerciais (T60b): réplica de MetaComercial/metasOlive do Base44. Valores inteiros ≥ 0.
-- Só o administrador cria e altera; o ambiente (teste/real) fixa-se na criação.
CREATE TABLE IF NOT EXISTS quero_metas_comerciais (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  user_id TEXT NOT NULL, periodo TEXT NOT NULL, tipo TEXT NOT NULL,
  valor_meta INTEGER NOT NULL DEFAULT 0 CHECK (valor_meta >= 0), unidade TEXT,
  status TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO','ATIVA','ENCERRADA')),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_quero_metas_user_periodo ON quero_metas_comerciais (user_id, periodo);
