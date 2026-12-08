-- Módulo CAMPO · Visibilidade PDV (T38f): Vis_MaterialCatalogo do Base44 (catálogo de materiais de merchandising).
CREATE TABLE IF NOT EXISTS vis_materiais (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  codigo TEXT NOT NULL, nome TEXT NOT NULL, categoria TEXT,
  unidade TEXT NOT NULL DEFAULT 'un.',
  stock_minimo INTEGER NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0 AND stock_minimo <= 1000000),
  custo_unitario_kz INTEGER NOT NULL DEFAULT 0 CHECK (custo_unitario_kz >= 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_por_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_vis_materiais_codigo ON vis_materiais (empresa_id, codigo) WHERE arquivado = 0;
