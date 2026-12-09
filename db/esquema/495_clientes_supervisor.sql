-- CRM · supervisor da carteira do cliente (T53r): chefia que acompanha o vendedor responsável.
ALTER TABLE crm_clientes ADD COLUMN supervisor_id TEXT REFERENCES colaboradores (id);
