-- Módulo ORGANIZAÇÃO · T33i: resolução do Botão do Pânico (promotor ligado ao colaborador, foto depois, resolvido em).
ALTER TABLE pedidos_panico ADD COLUMN promotor_id TEXT REFERENCES colaboradores (id);
ALTER TABLE pedidos_panico ADD COLUMN foto_depois_url TEXT;
ALTER TABLE pedidos_panico ADD COLUMN resolvido_em TEXT;
