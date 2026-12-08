-- Módulo CAMPO · Log de acessos aos links das ações (T41d): LogAcessoLink de gerirLinksAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS log_acessos_link (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  link_id TEXT REFERENCES links_acao (id), token TEXT, acao_id TEXT REFERENCES acoes_campo (id), acao_nome TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('INSCRICAO','CAMPO','CLIENTE')),
  identificador TEXT, nome TEXT, ip TEXT, user_agent TEXT, timezone TEXT, device TEXT,
  resultado TEXT NOT NULL DEFAULT 'SESSAO_ABERTA' CHECK (resultado IN ('SESSAO_ABERTA','ACESSO_INVALIDO','LINK_REVOGADO','LINK_EXPIRADO','REDIRECIONADO_MEU_PAINEL')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_log_acessos_link ON log_acessos_link (empresa_id, link_id, criado_em);
