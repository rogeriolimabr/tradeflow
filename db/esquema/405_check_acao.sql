-- Módulo CAMPO · vínculo da ficha do check diário à ação (T17f): réplica de CheckDiario.acao_id (derivado por loja e data).
ALTER TABLE checks_diarios ADD COLUMN acao_id TEXT REFERENCES acoes_campo (id);
CREATE INDEX IF NOT EXISTS ix_checks_diarios_acao ON checks_diarios (empresa_id, acao_id);
