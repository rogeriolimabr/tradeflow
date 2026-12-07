-- =====================================================================================
-- Módulo ACESSO · usuários e sessões
-- =====================================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT REFERENCES empresas (id),            -- NULL só para admin
  nome              TEXT NOT NULL,
  email             TEXT NOT NULL,
  papel             TEXT NOT NULL CHECK (papel IN ('admin', 'gestor', 'supervisor', 'promotor', 'cliente')),
  colaborador_id    TEXT REFERENCES colaboradores (id),
  ativo             INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  senha_hash        TEXT,
  deve_trocar_senha INTEGER NOT NULL DEFAULT 1 CHECK (deve_trocar_senha IN (0, 1)),
  ultimo_acesso     TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK ((papel = 'admin') = (empresa_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_usuarios_email ON usuarios (lower(email));

CREATE TABLE IF NOT EXISTS sessoes (
  id         TEXT PRIMARY KEY,                                 -- SHA-256 do token (o token nunca é guardado)
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,  -- excluir o usuário fecha as sessões
  criado_em  TEXT NOT NULL,
  expira_em  INTEGER NOT NULL,
  ip         TEXT,
  agente     TEXT
);
