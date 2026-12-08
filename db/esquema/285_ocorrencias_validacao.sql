-- Módulo CAMPO · ocorrências (T13i): evidência por tipo (stock e quantidade) e validação do supervisor carimbada pelo servidor.
ALTER TABLE ocorrencias ADD COLUMN evidencia_stock INTEGER CHECK (evidencia_stock IS NULL OR evidencia_stock >= 0);
ALTER TABLE ocorrencias ADD COLUMN evidencia_quantidade INTEGER CHECK (evidencia_quantidade IS NULL OR evidencia_quantidade >= 0);
ALTER TABLE ocorrencias ADD COLUMN validada_por TEXT;
ALTER TABLE ocorrencias ADD COLUMN validada_em TEXT;
