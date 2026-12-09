-- CATÁLOGO · saldo de abertura do produto (T56e): NULL = sem abertura aplicada (nunca inventar stock).
ALTER TABLE produtos ADD COLUMN saldo_abertura_un INTEGER;
