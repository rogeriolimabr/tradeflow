-- Itens do check (T13e): origem do ajuste de stock (carimbada pelo servidor) e hash do bloco (idempotência).
ALTER TABLE check_itens ADD COLUMN origem_ajuste TEXT CHECK (origem_ajuste IS NULL OR origem_ajuste IN ('FRENTE', 'MIGRACAO', 'CONTAGEM'));
ALTER TABLE check_itens ADD COLUMN ajuste_em TEXT;
ALTER TABLE check_itens ADD COLUMN ajuste_por TEXT;
ALTER TABLE check_itens ADD COLUMN hash_bloco TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS ux_check_itens_hash ON check_itens (empresa_id, hash_bloco) WHERE hash_bloco IS NOT NULL AND arquivado = 0;
