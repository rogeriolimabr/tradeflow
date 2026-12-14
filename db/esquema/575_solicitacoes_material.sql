-- Módulo CAMPO · T44: pedidos de material da promotora (SolicitacaoMaterial de gerirMateriaisCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS solicitacoes_material (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  ponto_id TEXT REFERENCES pontos_acao (id), ponto TEXT,
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT,
  material_nome TEXT NOT NULL, quantidade REAL NOT NULL DEFAULT 1, unidade TEXT NOT NULL DEFAULT 'un', motivo TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','REJEITADO','ATENDIDO')), data TEXT,
  decidido_por_nome TEXT, decidido_em TEXT, observacoes_decisao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_solicitacoes_material ON solicitacoes_material (empresa_id, acao_id, colaborador_id);
