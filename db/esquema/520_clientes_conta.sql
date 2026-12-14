-- CRM · conta contratante do cliente (T58e): liga o cliente à conta do portal, para o portal só mostrar os dados da própria conta.
ALTER TABLE crm_clientes ADD COLUMN conta_contratante_id TEXT REFERENCES contas_contratantes (id);
