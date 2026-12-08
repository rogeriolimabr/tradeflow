-- Módulo CAMPO · Links das ações (T41c): LinkAcao e gerirLinksAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS links_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, marca TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('INSCRICAO','CAMPO','CLIENTE')),
  token TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  expira_com_acao INTEGER NOT NULL DEFAULT 1 CHECK (expira_com_acao IN (0, 1)),
  valido_de TEXT, valido_ate TEXT, revogado_em TEXT, revogacao_motivo TEXT,
  acessos INTEGER NOT NULL DEFAULT 0, ultimo_acesso_em TEXT, ultimo_usuario_email TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_links_acao_token ON links_acao (token);
CREATE INDEX IF NOT EXISTS ix_links_acao ON links_acao (empresa_id, acao_id, tipo);
