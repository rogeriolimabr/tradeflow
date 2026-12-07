-- =====================================================================================
-- Aparência por empresa: cada cliente vê o TradeFlow com a sua marca e o seu início.
-- (cor_primaria já existe em 010.) Editável pelo gestor da empresa em Configurações.
-- =====================================================================================
ALTER TABLE empresas ADD COLUMN cor_secundaria TEXT CHECK (cor_secundaria IS NULL OR cor_secundaria GLOB '#[0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]');
ALTER TABLE empresas ADD COLUMN logo TEXT CHECK (logo IS NULL OR logo LIKE 'arq:%' OR logo LIKE 'https://%');
ALTER TABLE empresas ADD COLUMN tema_estilo TEXT CHECK (tema_estilo IS NULL OR tema_estilo IN ('COCKPIT', 'EXECUTIVO', 'COMPACTO'));
ALTER TABLE empresas ADD COLUMN tema_modo TEXT CHECK (tema_modo IS NULL OR tema_modo IN ('AUTOMATICO', 'ESCURO', 'CLARO'));
ALTER TABLE empresas ADD COLUMN inicio_blocos TEXT CHECK (inicio_blocos IS NULL OR inicio_blocos GLOB '[a-z]*');
