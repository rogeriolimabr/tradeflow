-- Módulo CAMPO · Visibilidade PDV (T38d): Vis_ProdutoLevantamento do Base44 (produto observado na loja durante uma visita).
CREATE TABLE IF NOT EXISTS vis_levantamentos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  operacao_id TEXT,
  loja_id TEXT NOT NULL REFERENCES lojas (id),
  visita_id TEXT NOT NULL REFERENCES vis_visitas (id),
  produto_id TEXT REFERENCES produtos (id),
  nome_produto TEXT NOT NULL, sku TEXT, ean TEXT, marca TEXT,
  quantidade_prateleira REAL CHECK (quantidade_prateleira IS NULL OR quantidade_prateleira >= 0),
  quantidade_estoque REAL CHECK (quantidade_estoque IS NULL OR quantidade_estoque >= 0),
  em_ruptura INTEGER NOT NULL DEFAULT 0 CHECK (em_ruptura IN (0, 1)),
  preco_observado INTEGER CHECK (preco_observado IS NULL OR preco_observado >= 0),
  frentes INTEGER CHECK (frentes IS NULL OR frentes >= 0),
  exposicao TEXT CHECK (exposicao IS NULL OR exposicao IN ('OTIMA','BOA','REGULAR','MA')),
  foto TEXT, observacao TEXT,
  usuario_id TEXT, usuario_nome TEXT, data_hora TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_vis_levantamentos_op ON vis_levantamentos (empresa_id, operacao_id) WHERE operacao_id IS NOT NULL AND arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_vis_levantamentos ON vis_levantamentos (empresa_id, loja_id, visita_id);
