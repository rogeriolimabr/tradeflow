-- Módulo CAMPO · T42h: reverter check-out por engano (réplica de presencaAcao reverter_checkout do Base44); guarda os valores originais.
ALTER TABLE presencas_acao ADD COLUMN checkout_revertido INTEGER NOT NULL DEFAULT 0 CHECK (checkout_revertido IN (0, 1));
ALTER TABLE presencas_acao ADD COLUMN checkout_revertido_motivo TEXT;
ALTER TABLE presencas_acao ADD COLUMN checkout_revertido_por_id TEXT;
ALTER TABLE presencas_acao ADD COLUMN checkout_revertido_por_nome TEXT;
ALTER TABLE presencas_acao ADD COLUMN checkout_revertido_em TEXT;
ALTER TABLE presencas_acao ADD COLUMN checkout_original_em TEXT;
ALTER TABLE presencas_acao ADD COLUMN checkout_original_status TEXT;
ALTER TABLE presencas_acao ADD COLUMN motivo_reversao TEXT;
