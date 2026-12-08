-- Módulo CAMPO · pedido de cadastro de loja não listada (T13o): nome indicado na ficha do check e marca na fila de atribuições.
ALTER TABLE checks_diarios ADD COLUMN loja_nao_listada_nome TEXT;
ALTER TABLE atribuicoes_confirmar ADD COLUMN loja_nao_listada INTEGER;
