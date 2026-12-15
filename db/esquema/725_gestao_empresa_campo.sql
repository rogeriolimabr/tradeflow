-- Módulo CAMPO · T49b: links de gestão da empresa (LinkGestaoEmpresaCampo, só o hash do token) e pessoas da gestão (PessoaGestao).
CREATE TABLE IF NOT EXISTS links_gestao_empresa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  empresa_nome TEXT, tipo TEXT NOT NULL DEFAULT 'GESTAO' CHECK (tipo IN ('GESTAO','CADASTRO')),
  emails_autorizados TEXT NOT NULL, token_hash TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), expira_em TEXT NOT NULL, revogado_em TEXT,
  acessos INTEGER NOT NULL DEFAULT 0, ultimo_acesso_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_links_gestao_empresa ON links_gestao_empresa (empresa_id, ativo);
CREATE TABLE IF NOT EXISTS pessoas_gestao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, email TEXT NOT NULL, telefone TEXT,
  funcao TEXT NOT NULL DEFAULT 'PROMOTORA' CHECK (funcao IN ('PROMOTORA','SUPERVISOR','COORDENADOR','GESTOR','RESPONSAVEL_AGENCIA')),
  user_id TEXT, status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','INATIVO','PENDENTE')), observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pessoas_gestao ON pessoas_gestao (empresa_id, email);
