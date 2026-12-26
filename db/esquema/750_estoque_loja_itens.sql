-- Módulo CAMPO · EstoqueLojaItem do Base44 (app Campo, função estoqueLoja): stock por visita, loja e produto.
CREATE TABLE IF NOT EXISTS estoque_loja_itens (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  visita_id TEXT, acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, colaborador_id TEXT,
  ponto TEXT NOT NULL, data TEXT NOT NULL, produto_id TEXT, produto_nome TEXT NOT NULL, marca TEXT, categoria TEXT, unidade TEXT NOT NULL DEFAULT 'UN',
  estoque_qtd REAL CHECK (estoque_qtd IS NULL OR estoque_qtd >= 0),
  frente_unidades REAL NOT NULL DEFAULT 0 CHECK (frente_unidades >= 0), armazem_unidades REAL NOT NULL DEFAULT 0 CHECK (armazem_unidades >= 0),
  stock_unidades REAL NOT NULL DEFAULT 0 CHECK (stock_unidades >= 0), stock_minimo REAL NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  rutura INTEGER NOT NULL DEFAULT 0 CHECK (rutura IN (0, 1)),
  pvp_praticado REAL NOT NULL DEFAULT 0 CHECK (pvp_praticado >= 0), pvp_referencia REAL NOT NULL DEFAULT 0 CHECK (pvp_referencia >= 0),
  validade TEXT, frente_facas REAL NOT NULL DEFAULT 0 CHECK (frente_facas >= 0), vendas_unidades REAL NOT NULL DEFAULT 0 CHECK (vendas_unidades >= 0),
  preco_concorrente REAL NOT NULL DEFAULT 0 CHECK (preco_concorrente >= 0), concorrente_nome TEXT,
  dias_cobertura REAL NOT NULL DEFAULT 0 CHECK (dias_cobertura >= 0), observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_estoque_loja_itens ON estoque_loja_itens (empresa_id, acao_id, data);
