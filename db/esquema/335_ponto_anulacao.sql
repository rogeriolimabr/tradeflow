-- Ponto digital (T15): quem anulou a falta e quando, carimbados pelo servidor (anularFaltaPonto do Base44).
ALTER TABLE ponto ADD COLUMN anulado_por TEXT;
ALTER TABLE ponto ADD COLUMN anulado_em TEXT;
