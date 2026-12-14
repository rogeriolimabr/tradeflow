-- Módulo ORGANIZAÇÃO · T32a: rede social interna (PostRedeSocial do Base44). Autor, empresa, curtidas e moderação vêm do servidor.
CREATE TABLE IF NOT EXISTS posts_rede_social (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  autor_id TEXT NOT NULL, autor_nome TEXT, autor_role TEXT,
  texto TEXT NOT NULL, imagem_url TEXT, anexos TEXT, link_externo TEXT,
  tipo TEXT NOT NULL DEFAULT 'POST' CHECK (tipo IN ('POST','CONQUISTA','INSIGHT_IA','RESUMO','PRODUTO_CLIENTE','ACAO_COMERCIAL','TREINAMENTO','VIDEO_BOAS_PRATICAS')),
  visibilidade TEXT NOT NULL DEFAULT 'EMPRESA' CHECK (visibilidade IN ('EMPRESA','AMIGOS')),
  curtidas INTEGER NOT NULL DEFAULT 0 CHECK (curtidas >= 0), curtidores TEXT,
  moderacao_status TEXT NOT NULL DEFAULT 'APROVADO' CHECK (moderacao_status IN ('APROVADO','REJEITADO')),
  moderacao_motivo TEXT, moderado_por TEXT, moderado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_posts_rede_social ON posts_rede_social (empresa_id, moderacao_status, criado_em);
