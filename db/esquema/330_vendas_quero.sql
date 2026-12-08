-- QUERO · vendas e eventos de venda (T55): réplica de Venda/EventoVenda do Base44 (confirmarVendaOlive, cancelarVendaOlive).
-- Kz inteiros. Estado, valores e carimbos só do servidor; eventos são um livro que não se altera.
CREATE TABLE IF NOT EXISTS quero_vendas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  numero TEXT NOT NULL, pedido_id TEXT NOT NULL REFERENCES quero_pedidos (id),
  cliente_id TEXT, cliente_nome TEXT, vendedor_id TEXT, data TEXT,
  valor_reconhecido INTEGER NOT NULL DEFAULT 0 CHECK (valor_reconhecido >= 0),
  valor_cancelado INTEGER NOT NULL DEFAULT 0 CHECK (valor_cancelado >= 0),
  valor_liquido INTEGER NOT NULL DEFAULT 0 CHECK (valor_liquido >= 0),
  status TEXT NOT NULL DEFAULT 'CONFIRMADA' CHECK (status IN ('CONFIRMADA','CANCELADA','ANULADA')),
  motivo_cancelamento TEXT, cancelada_em TEXT, cancelada_por TEXT,
  mercadoria_por_receber INTEGER NOT NULL DEFAULT 0 CHECK (mercadoria_por_receber IN (0, 1)),
  request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_vendas_numero ON quero_vendas (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_vendas_request ON quero_vendas (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_quero_vendas_pedido ON quero_vendas (pedido_id);
CREATE TABLE IF NOT EXISTS quero_eventos_venda (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  venda_id TEXT NOT NULL, pedido_id TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('RECONHECIMENTO','DEVOLUCAO_RECEBIDA','CANCELAMENTO_VENDA')),
  valor INTEGER NOT NULL, mes TEXT NOT NULL, data_hora TEXT NOT NULL,
  responsavel_id TEXT, motivo TEXT, request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_eventos_venda_request ON quero_eventos_venda (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_quero_eventos_venda_venda ON quero_eventos_venda (venda_id);
