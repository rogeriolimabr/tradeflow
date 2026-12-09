-- Módulo CAMPO · Horário da ação (T42d): janelas de check-in/check-out e horário por dia da semana (réplica de Acao.horario_*, checkin_*, checkout_*, horarios_por_dia).
ALTER TABLE acoes_campo ADD COLUMN horario_inicio TEXT;
ALTER TABLE acoes_campo ADD COLUMN horario_fim TEXT;
ALTER TABLE acoes_campo ADD COLUMN checkin_inicio TEXT;
ALTER TABLE acoes_campo ADD COLUMN checkin_fim TEXT;
ALTER TABLE acoes_campo ADD COLUMN checkout_inicio TEXT;
ALTER TABLE acoes_campo ADD COLUMN checkout_fim TEXT;
ALTER TABLE acoes_campo ADD COLUMN permitir_fora_horario INTEGER NOT NULL DEFAULT 0 CHECK (permitir_fora_horario IN (0, 1));
ALTER TABLE acoes_campo ADD COLUMN horarios_por_dia TEXT NOT NULL DEFAULT '[]';
