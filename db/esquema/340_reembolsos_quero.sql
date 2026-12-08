-- QUERO · reembolsos ao cliente (T54c): réplica de Reembolso/reembolsoOlive do Base44. Kz inteiros.
-- Estado e carimbos de quem/quando só do servidor; quem solicita não autoriza (separação de funções).
CREATE TABLE IF NOT EXISTS quero_reembolsos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  numero TEXT NOT NULL, pedido_id TEXT NOT NULL REFERENCES quero_pedidos (id),
  cliente_id TEXT, cliente_nome TEXT,
  valor INTEGER NOT NULL CHECK (valor >= 1), motivo TEXT NOT NULL, referencia TEXT,
  status TEXT NOT NULL DEFAULT 'SOLICITADO' CHECK (status IN ('SOLICITADO','AUTORIZADO','CONFIRMADO','ANULADO')),
  solicitado_por TEXT, autorizado_por TEXT, autorizado_em TEXT, autorizacao_selo TEXT,
  data_pagamento TEXT, comprovativo TEXT, confirmado_por TEXT, confirmado_em TEXT,
  motivo_anulacao TEXT, anulado_por TEXT, anulado_em TEXT, aviso TEXT,
  request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_reembolsos_numero ON quero_reembolsos (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_reembolsos_request ON quero_reembolsos (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_quero_reembolsos_pedido ON quero_reembolsos (pedido_id);
