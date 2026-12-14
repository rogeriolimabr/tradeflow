-- Módulo ORGANIZAÇÃO · T33j: resolução do Botão do Pânico (promotor atribuído, foto depois, resolvido em).
ALTER TABLE pedidos_panico ADD COLUMN promotor_id TEXT REFERENCES colaboradores (id);
ALTER TABLE pedidos_panico ADD COLUMN foto_depois_url TEXT;
ALTER TABLE pedidos_panico ADD COLUMN resolvido_em TEXT;
