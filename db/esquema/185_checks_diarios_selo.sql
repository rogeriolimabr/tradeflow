-- Check diário (T13d): selo Loja Perfeita calculado no servidor (itens sem ruptura, score 100, fotos antes e depois).
ALTER TABLE checks_diarios ADD COLUMN loja_perfeita INTEGER CHECK (loja_perfeita IS NULL OR loja_perfeita IN (0, 1));
