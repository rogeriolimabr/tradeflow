-- Módulo CAMPO · T42l: foto do check-in (réplica de foto_checkin_* / anexar_foto_checkin do Base44); pode ficar pendente (offline) e anexar-se depois.
ALTER TABLE presencas_acao ADD COLUMN foto_checkin_uri TEXT;
ALTER TABLE presencas_acao ADD COLUMN foto_checkin_em TEXT;
ALTER TABLE presencas_acao ADD COLUMN foto_checkin_origem TEXT CHECK (foto_checkin_origem IN ('CAMARA_DIRETA','OFFLINE','SEM_FOTO_FALHA'));
ALTER TABLE presencas_acao ADD COLUMN foto_checkin_pendente INTEGER NOT NULL DEFAULT 0 CHECK (foto_checkin_pendente IN (0, 1));
ALTER TABLE presencas_acao ADD COLUMN motivo_sem_foto TEXT;
