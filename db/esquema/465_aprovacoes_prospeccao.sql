-- CRM · aprovação de prospeção (T62b): réplica de AprovacaoProspeccao do Base44 (aprovarProspeccaoOlive).
-- Nasce PENDENTE; só a supervisão decide, uma vez; decisor, hora, mês e data de cadastro vêm do servidor.
CREATE TABLE IF NOT EXISTS crm_aprovacoes_prospeccao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  cliente_id TEXT NOT NULL REFERENCES crm_clientes (id),
  cliente_codigo TEXT, cliente_nome TEXT NOT NULL,
  cadastrado_por_user_id TEXT, cadastrado_por_nome TEXT,
  aprovado_por_user_id TEXT, aprovado_por_nome TEXT, aprovado_em TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','REJEITADO')),
  mes TEXT NOT NULL, data_cadastro TEXT, dados_json TEXT, motivo_rejeicao TEXT,
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  request_id TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_aprovacoes_prospeccao_request ON crm_aprovacoes_prospeccao (request_id);
CREATE INDEX IF NOT EXISTS ix_crm_aprovacoes_prospeccao_cliente ON crm_aprovacoes_prospeccao (cliente_id);
CREATE INDEX IF NOT EXISTS ix_crm_aprovacoes_prospeccao_mes ON crm_aprovacoes_prospeccao (mes, status);
