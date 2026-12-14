-- Módulo CAMPO · T43l: correção da troca pela supervisão, com histórico (editar_troca_supervisor do Base44).
ALTER TABLE participantes_voucher ADD COLUMN correcao_voucher_numero TEXT;
ALTER TABLE participantes_voucher ADD COLUMN correcao_loja_nome TEXT;
ALTER TABLE participantes_voucher ADD COLUMN correcao_motivo TEXT;
ALTER TABLE participantes_voucher ADD COLUMN editado_supervisor INTEGER NOT NULL DEFAULT 0 CHECK (editado_supervisor IN (0, 1));
ALTER TABLE participantes_voucher ADD COLUMN correcoes_historico TEXT;
