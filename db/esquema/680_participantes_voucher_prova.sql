-- Módulo CAMPO · T43k: foto de entrega dos vouchers e números dos cupões no participante da troca (ParticipanteVoucher do Base44).
ALTER TABLE participantes_voucher ADD COLUMN foto_cupom_uri TEXT;
ALTER TABLE participantes_voucher ADD COLUMN origem_cupom TEXT NOT NULL DEFAULT 'GALERIA' CHECK (origem_cupom IN ('CAMARA_DIRETA', 'CAMARA_SISTEMA', 'GALERIA', 'OFFLINE', 'SEM_FOTO'));
ALTER TABLE participantes_voucher ADD COLUMN prova_entrega INTEGER NOT NULL DEFAULT 0 CHECK (prova_entrega IN (0, 1));
ALTER TABLE participantes_voucher ADD COLUMN prova_parcial INTEGER NOT NULL DEFAULT 0 CHECK (prova_parcial IN (0, 1));
ALTER TABLE participantes_voucher ADD COLUMN foto_cupom_em TEXT;
ALTER TABLE participantes_voucher ADD COLUMN foto_cupom_lat REAL;
ALTER TABLE participantes_voucher ADD COLUMN foto_cupom_lng REAL;
ALTER TABLE participantes_voucher ADD COLUMN foto_cupom_precisao_m REAL;
ALTER TABLE participantes_voucher ADD COLUMN voucher_numero TEXT;
