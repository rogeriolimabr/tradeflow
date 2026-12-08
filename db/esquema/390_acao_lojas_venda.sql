-- Módulo CAMPO · lojas da ação e vínculo da venda à ação (T17c): réplica de Acao.lojas_ids e de VendaCampo.acao_id.
ALTER TABLE acoes_campo ADD COLUMN lojas_ids TEXT NOT NULL DEFAULT '[]';
ALTER TABLE vendas ADD COLUMN acao_id TEXT REFERENCES acoes_campo (id);
CREATE INDEX IF NOT EXISTS ix_vendas_acao ON vendas (empresa_id, acao_id);
