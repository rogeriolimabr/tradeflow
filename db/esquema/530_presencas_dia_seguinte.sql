-- Módulo CAMPO · T42h: visita de véspera fechada no dia seguinte (réplica de presencaAcao fechar_dia_anterior do Base44).
ALTER TABLE presencas_acao ADD COLUMN fechado_no_dia_seguinte INTEGER NOT NULL DEFAULT 0 CHECK (fechado_no_dia_seguinte IN (0, 1));
ALTER TABLE presencas_acao ADD COLUMN fechado_no_dia_seguinte_em TEXT;
