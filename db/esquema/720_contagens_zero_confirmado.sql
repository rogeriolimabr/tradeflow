-- Módulo CAMPO · Issue #250: guarda quem confirmou «tudo a zero» e quando, para `avaliar_lote` não desfazer a confirmação.
ALTER TABLE contagens_stock_campo ADD COLUMN zero_confirmado_por TEXT;
ALTER TABLE contagens_stock_campo ADD COLUMN zero_confirmado_em TEXT;
