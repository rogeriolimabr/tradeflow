-- CRM · T26a: catálogo de produtos concorrentes (ProdutoConcorrente do Base44). Referência de mercado, nunca stock nem venda.
CREATE TABLE IF NOT EXISTS crm_produtos_concorrentes (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, marca TEXT, fabricante TEXT, categoria TEXT, subcategoria TEXT,
  ean TEXT, sku TEXT, embalagem TEXT, peso_volume TEXT, observacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_produtos_concorrentes ON crm_produtos_concorrentes (empresa_id, ean);
