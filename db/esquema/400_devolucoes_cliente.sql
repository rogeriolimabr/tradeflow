-- QUERO · devolução de cliente (T52f): réplica de entregaOlive 'registar_devolucao_cliente'. Só se acrescenta (não se altera nem arquiva).
-- Só o conforme repõe stock (movimento DEVOLUCAO no local de saída da entrega).
CREATE TABLE IF NOT EXISTS quero_devolucoes_cliente (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  pedido_id TEXT NOT NULL REFERENCES quero_pedidos (id), produto_id TEXT NOT NULL,
  quantidade REAL NOT NULL CHECK (quantidade > 0),
  condicao TEXT NOT NULL DEFAULT 'CONFORME' CHECK (condicao IN ('CONFORME','DANIFICADA','NAO_CONFERIDA')),
  motivo TEXT NOT NULL, recebedor_user_id TEXT NOT NULL, local_id TEXT, efeito_financeiro INTEGER NOT NULL DEFAULT 1 CHECK (efeito_financeiro IN (0, 1)),
  request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_devolucoes_request ON quero_devolucoes_cliente (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_quero_devolucoes_pedido ON quero_devolucoes_cliente (pedido_id);
