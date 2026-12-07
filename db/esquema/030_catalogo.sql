-- =====================================================================================
-- Módulo CATÁLOGO · marcas e produtos — ÚNICO catálogo do ecossistema
-- O QUERO, o KubuKa e o TradeFlow usam ESTA tabela de produtos (nada de catálogos paralelos).
-- Código do produto = SKU (código interno) ou EAN (código de barras): ambos únicos por empresa.
-- =====================================================================================

CREATE TABLE IF NOT EXISTS marcas (
  id         TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome       TEXT NOT NULL,
  tipo       TEXT CHECK (tipo IN ('PROPRIA', 'CONCORRENTE')),
  categoria  TEXT,
  cor        TEXT,
  ativo      INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_marcas_nome ON marcas (empresa_id, lower(nome));

CREATE TABLE IF NOT EXISTS produtos (
  id                      TEXT PRIMARY KEY,
  empresa_id              TEXT NOT NULL REFERENCES empresas (id),
  nome                    TEXT NOT NULL,
  sku                     TEXT,                                -- NOVO: código interno (CRM/KubuKa usam sku)
  ean                     TEXT CHECK (ean IS NULL OR (length(ean) BETWEEN 8 AND 14 AND ean NOT GLOB '*[^0-9]*')),
  ean_valido              INTEGER CHECK (ean_valido IN (0, 1)),
  marca_id                TEXT REFERENCES marcas (id),
  status                  TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'PENDENTE', 'INATIVO')),
  preco_kz                REAL CHECK (preco_kz IS NULL OR preco_kz >= 0),     -- NULL = preço desconhecido
  categoria               TEXT,
  embalagem               TEXT,
  -- NOVO: unidade de venda. Bidões: unidades_por_embalagem / conteudo_litros ficam NULL se não houver quantidade.
  unidade_venda           TEXT CHECK (unidade_venda IN ('UN', 'CX', 'BIDAO', 'L', 'KG')),
  unidades_por_embalagem  INTEGER CHECK (unidades_por_embalagem IS NULL OR unidades_por_embalagem > 0),
  conteudo_litros         REAL CHECK (conteudo_litros IS NULL OR conteudo_litros > 0),
  tipo                    TEXT CHECK (tipo IN ('PROPRIO', 'CONCORRENTE')),
  curva                   TEXT CHECK (curva IN ('A', 'B', 'C', 'NAO_CLASSIFICADO')),
  descricao               TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_produtos_sku ON produtos (empresa_id, upper(sku)) WHERE sku IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_produtos_ean ON produtos (empresa_id, ean)        WHERE ean IS NOT NULL;
-- Um código não pode ser SKU de um produto e EAN de outro (procura "por código" nunca fica ambígua).
CREATE TRIGGER IF NOT EXISTS produtos_codigo_sem_ambiguidade_ins BEFORE INSERT ON produtos
WHEN EXISTS (SELECT 1 FROM produtos p WHERE p.empresa_id = NEW.empresa_id AND p.id <> NEW.id
             AND ((NEW.sku IS NOT NULL AND p.ean = NEW.sku) OR (NEW.ean IS NOT NULL AND upper(p.sku) = upper(NEW.ean))))
BEGIN SELECT RAISE(ABORT, 'Código já usado por outro produto (SKU/EAN).'); END;
CREATE TRIGGER IF NOT EXISTS produtos_codigo_sem_ambiguidade_upd BEFORE UPDATE OF sku, ean ON produtos
WHEN EXISTS (SELECT 1 FROM produtos p WHERE p.empresa_id = NEW.empresa_id AND p.id <> NEW.id
             AND ((NEW.sku IS NOT NULL AND p.ean = NEW.sku) OR (NEW.ean IS NOT NULL AND upper(p.sku) = upper(NEW.ean))))
BEGIN SELECT RAISE(ABORT, 'Código já usado por outro produto (SKU/EAN).'); END;
