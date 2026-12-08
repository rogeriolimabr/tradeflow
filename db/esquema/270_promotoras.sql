-- =====================================================================================
-- Módulo ORGANIZAÇÃO · promotoras (T35): réplica de Promotora e dos links de inscrição do Base44.
-- Estado, carimbos de aprovação, histórico e token do link vêm do servidor.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS promotoras (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome_completo TEXT NOT NULL, telefone TEXT NOT NULL, email TEXT, data_nascimento TEXT, genero TEXT,
  provincia TEXT, municipio TEXT, area_actuacao TEXT, disponibilidade TEXT, experiencia TEXT, trabalhos_anteriores TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADA','REJEITADA','SUSPENSA')),
  cliente_vinculado_id TEXT REFERENCES empresas (id),
  link_id TEXT, acao_origem_nome TEXT, data_inscricao TEXT, data_aprovacao TEXT, aprovado_por_nome TEXT,
  motivo_rejeicao TEXT, observacoes TEXT, historico TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS links_promotora (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  token TEXT NOT NULL, acao_nome TEXT, expira_em TEXT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), criado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_links_promotora_token ON links_promotora (token);
