-- Módulo CAMPO · T43m: números dos cupões atribuídos automaticamente a partir do bloco da loja (AUTO_NUMEROS do Base44).
ALTER TABLE participantes_voucher ADD COLUMN numeros_automaticos INTEGER NOT NULL DEFAULT 0 CHECK (numeros_automaticos IN (0, 1));
ALTER TABLE participantes_voucher ADD COLUMN voucher_numero_auto TEXT;
