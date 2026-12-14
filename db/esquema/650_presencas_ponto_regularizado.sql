-- Módulo CAMPO · T42m: ponto regularizado a partir do diário (réplica de regularizarPontoCampo do Base44); a visita do diário fica como trilho.
ALTER TABLE presencas_acao ADD COLUMN ponto_regularizado INTEGER NOT NULL DEFAULT 0 CHECK (ponto_regularizado IN (0, 1));
ALTER TABLE presencas_acao ADD COLUMN regularizado_de_visita_id TEXT;
ALTER TABLE presencas_acao ADD COLUMN regularizado_por_id TEXT;
ALTER TABLE presencas_acao ADD COLUMN regularizado_por_nome TEXT;
ALTER TABLE presencas_acao ADD COLUMN regularizado_em TEXT;
