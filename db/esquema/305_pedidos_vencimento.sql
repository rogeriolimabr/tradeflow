-- QUERO · pedidos (T52c): ao aprovar, o servidor carimba o prazo de crédito (condição em vigor) e o vencimento
-- (hoje + prazo; sem crédito, a data do pedido), como no pedidoOlive do Base44.
ALTER TABLE quero_pedidos ADD COLUMN prazo_dias INTEGER;
ALTER TABLE quero_pedidos ADD COLUMN data_vencimento TEXT;
