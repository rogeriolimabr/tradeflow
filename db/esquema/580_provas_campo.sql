-- Módulo CAMPO · T44: provas de produto (ProvaCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS provas_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, promotora_user_id TEXT,
  produto_id TEXT, produto_nome TEXT NOT NULL, quantidade REAL NOT NULL DEFAULT 1, unidade TEXT,
  cliente_nome TEXT, local TEXT, data TEXT NOT NULL, observacoes TEXT, feedback_consumidor TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_provas_campo ON provas_campo (empresa_id, acao_id, data);
