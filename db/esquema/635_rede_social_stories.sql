-- Módulo ORGANIZAÇÃO · T32b/T32c: stories (StoryRedeSocial do Base44, expiram em 24 h) e comentários das publicações.
CREATE TABLE IF NOT EXISTS stories_rede_social (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  autor_id TEXT NOT NULL, autor_nome TEXT, midia_url TEXT NOT NULL,
  tipo_midia TEXT NOT NULL DEFAULT 'imagem' CHECK (tipo_midia IN ('imagem','video')), legenda TEXT,
  visualizacoes TEXT, expira_em TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_stories_rede_social ON stories_rede_social (empresa_id, expira_em);
CREATE TABLE IF NOT EXISTS comentarios_rede_social (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  post_id TEXT NOT NULL REFERENCES posts_rede_social (id), autor_id TEXT NOT NULL, autor_nome TEXT, texto TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_comentarios_rede_social ON comentarios_rede_social (post_id, criado_em);
