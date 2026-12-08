-- CATÁLOGO · stock mínimo do produto (T56c): 0 = sem alerta de ruptura.
ALTER TABLE produtos ADD COLUMN estoque_minimo INTEGER DEFAULT 0;
