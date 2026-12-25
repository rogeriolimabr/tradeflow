-- Módulo PDV · a loja usa sortido (T29c): réplica de Loja.usa_sortido do Base44.
ALTER TABLE lojas ADD COLUMN usa_sortido INTEGER NOT NULL DEFAULT 0;
