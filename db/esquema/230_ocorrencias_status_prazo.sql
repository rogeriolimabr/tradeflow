-- Módulo CAMPO · ocorrências (T13g): estado do prazo calculado no servidor (NO_PRAZO, PROXIMO_VENCIMENTO, VENCIDO).
ALTER TABLE ocorrencias ADD COLUMN status_prazo TEXT CHECK (status_prazo IS NULL OR status_prazo IN ('NO_PRAZO','PROXIMO_VENCIMENTO','VENCIDO'));
