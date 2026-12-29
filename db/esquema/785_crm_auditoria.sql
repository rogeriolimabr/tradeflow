-- CRM · auditoria de edição (T58q): réplica de LogAuditoria e OperacaoControlo do Base44 (oliveAuditoriaEdicao.ts).
-- O registo de auditoria é só do servidor e imutável; a operação de controlo guarda o snapshot e o estado da publicação.
CREATE TABLE IF NOT EXISTS crm_log_auditoria (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  entidade TEXT NOT NULL CHECK (entidade IN ('Influencer','Campanha','Publicacao','Despesa')),
  entidade_id TEXT NOT NULL, tipo TEXT NOT NULL, resumo TEXT, operacao_id TEXT,
  utilizador_id TEXT, utilizador_nome TEXT, data_hora TEXT NOT NULL, is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS crm_operacoes_controlo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  entidade TEXT NOT NULL CHECK (entidade IN ('Influencer','Campanha','Publicacao','Despesa')),
  entidade_id TEXT NOT NULL, payload_json TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (estado IN ('PENDENTE','CONFIRMADA','MANUAL')),
  motivo_manual TEXT, auditoria_id TEXT, auditoria_claim_token TEXT, is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
