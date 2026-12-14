-- Módulo CAMPO · T43: pedidos de correção do número de um cupão (PedidoCorrecaoCupao de campanhaVouchers do Base44, app Campo).
CREATE TABLE IF NOT EXISTS pedidos_correcao_cupao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, loja_nome TEXT NOT NULL,
  colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT,
  numero_anterior TEXT NOT NULL, numero_novo TEXT,
  motivo TEXT NOT NULL CHECK (motivo IN ('NUMERO_ILEGIVEL','CUPOM_DANIFICADO','ENGANO_COPIAR','OUTRO')), detalhe TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','RECUSADO')),
  decidido_por_id TEXT, decidido_por_nome TEXT, decidido_em TEXT, motivo_decisao TEXT,
  solicitado_em TEXT, data TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_correcao_cupao ON pedidos_correcao_cupao (empresa_id, status, data);
