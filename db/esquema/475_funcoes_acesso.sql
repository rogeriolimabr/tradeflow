-- Módulo ACESSO · Funções e permissões por empresa (TRBACb): RBAC configurável. Uma linha por função da empresa.
CREATE TABLE IF NOT EXISTS funcoes_acesso (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  chave TEXT NOT NULL, nome TEXT NOT NULL, descricao TEXT,
  permissoes TEXT NOT NULL DEFAULT '{}',
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_funcoes_acesso_chave ON funcoes_acesso (empresa_id, chave);
