-- CRM · marketing (T59b): réplica de Influencer, Campanha e Publicacao do Base44 (marketingOlive).
-- Só a administração escreve. Dinheiro em Kz inteiros; ambiente (teste/real) e conta contratante herdados da campanha.
CREATE TABLE IF NOT EXISTS crm_influencers (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, contacto TEXT, email TEXT, canais TEXT,
  fee_acordado INTEGER NOT NULL DEFAULT 0 CHECK (fee_acordado >= 0),
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','INATIVO')),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  conta_contratante_id TEXT REFERENCES contas_contratantes (id),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS crm_campanhas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL,
  orcamento_previsto INTEGER NOT NULL DEFAULT 0 CHECK (orcamento_previsto >= 0),
  orcamento_executado INTEGER NOT NULL DEFAULT 0 CHECK (orcamento_executado >= 0),
  influencer_ids TEXT,
  status TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO','ATIVA','CONCLUIDA','CANCELADA')),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  conta_contratante_id TEXT REFERENCES contas_contratantes (id),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS crm_publicacoes (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  campanha_id TEXT NOT NULL REFERENCES crm_campanhas (id),
  influencer_id TEXT REFERENCES crm_influencers (id),
  canal TEXT NOT NULL DEFAULT 'INSTAGRAM_FEED',
  status TEXT NOT NULL DEFAULT 'PLANEADA' CHECK (status IN ('PLANEADA','PUBLICADA','CANCELADA')),
  aprovada INTEGER NOT NULL DEFAULT 0 CHECK (aprovada IN (0, 1)),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  conta_contratante_id TEXT REFERENCES contas_contratantes (id),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_publicacoes_campanha ON crm_publicacoes (campanha_id);
