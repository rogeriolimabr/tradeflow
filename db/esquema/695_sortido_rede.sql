-- Módulo CAMPO · T29: sortido por rede e por loja (SortidoRede do Base44).
CREATE TABLE IF NOT EXISTS sortido_rede (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  rede TEXT, loja_id TEXT REFERENCES lojas (id), loja_nome TEXT,
  produto_id TEXT NOT NULL REFERENCES produtos (id), produto_nome TEXT, ean TEXT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_sortido_rede ON sortido_rede (empresa_id, rede, loja_id);
