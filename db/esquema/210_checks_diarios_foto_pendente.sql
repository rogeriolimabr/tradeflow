-- Ficha do check (T13f): foto pendente do supervisor (calculada no servidor) e versão da aplicação (telemetria).
ALTER TABLE checks_diarios ADD COLUMN foto_pendente_supervisor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE checks_diarios ADD COLUMN app_versao TEXT;
