-- Módulo CAMPO · pedido de correção ligado à troca (T43s): troca onde está o número a corrigir (participantes_voucher).
ALTER TABLE pedidos_correcao_cupao ADD COLUMN participante_id TEXT;
