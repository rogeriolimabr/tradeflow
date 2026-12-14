-- CRM · T26c: produto comparável nosso e diferença de preço (%), fixados pelo servidor na observação da concorrência.
ALTER TABLE crm_inteligencia_concorrente ADD COLUMN produto_comparavel_id TEXT REFERENCES produtos (id);
ALTER TABLE crm_inteligencia_concorrente ADD COLUMN produto_comparavel TEXT;
ALTER TABLE crm_inteligencia_concorrente ADD COLUMN diferenca_preco_pct INTEGER;
