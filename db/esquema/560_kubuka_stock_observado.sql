-- KUBUKA · stock observado na visita (T56g): réplica de StockObservado do Base44 (Estoque.jsx).
-- Observação de prateleira: quantidade vista, ruptura, preço praticado e concorrente. Não mexe no saldo oficial.
CREATE TABLE IF NOT EXISTS kubuka_stock_observado (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  visita_id TEXT NOT NULL, cliente_id TEXT NOT NULL, produto_id TEXT,
  sku TEXT, produto_nome TEXT, cliente_nome TEXT, conta_contratante_id TEXT,
  quantidade_obs INTEGER CHECK (quantidade_obs IS NULL OR quantidade_obs >= 0),
  ruptura INTEGER NOT NULL DEFAULT 0 CHECK (ruptura IN (0, 1)),
  preco_praticado INTEGER CHECK (preco_praticado IS NULL OR preco_praticado >= 0),
  concorrente TEXT, data TEXT NOT NULL, observacao TEXT, request_id TEXT, registado_por TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_stock_obs_request ON kubuka_stock_observado (empresa_id, request_id) WHERE request_id IS NOT NULL;
