-- QUERO · pagamentos e despesas (T54a): réplica de Pagamento e Despesa do Base44 (pagamentoOlive, despesaOlive).
-- Valores em Kz inteiros. Estado do pagamento e dados de validação/estorno só do servidor.
CREATE TABLE IF NOT EXISTS quero_pagamentos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  numero TEXT NOT NULL, pedido_id TEXT NOT NULL REFERENCES quero_pedidos (id),
  cliente_id TEXT, cliente_nome TEXT,
  valor INTEGER NOT NULL CHECK (valor >= 1),
  data TEXT NOT NULL, metodo TEXT NOT NULL CHECK (metodo IN ('NUMERARIO','TRANSFERENCIA','MULTICAIXA','DEPOSITO','OUTRO')),
  referencia TEXT, observacoes TEXT,
  status TEXT NOT NULL DEFAULT 'REGISTADO' CHECK (status IN ('REGISTADO','VALIDADO','ESTORNADO')),
  validado_por TEXT, validado_em TEXT, estornado_em TEXT, estornado_motivo TEXT,
  request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pagamentos_numero ON quero_pagamentos (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_pagamentos_request ON quero_pagamentos (request_id) WHERE request_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_quero_pagamentos_pedido ON quero_pagamentos (pedido_id);
CREATE TABLE IF NOT EXISTS quero_despesas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  descricao TEXT NOT NULL, categoria TEXT NOT NULL,
  valor INTEGER NOT NULL CHECK (valor >= 1),
  data TEXT NOT NULL, fornecedor TEXT, referencia TEXT, observacoes TEXT, motivo_correcao TEXT,
  status TEXT NOT NULL DEFAULT 'REGISTADA' CHECK (status IN ('REGISTADA','CONTABILIZADA')),
  request_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_despesas_request ON quero_despesas (request_id) WHERE request_id IS NOT NULL;
