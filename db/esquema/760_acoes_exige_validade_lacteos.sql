-- Módulo CAMPO · validade dos lácteos obrigatória ao fechar a visita, por ação (T45m): réplica de Acao.exige_validade_lacteos.
ALTER TABLE acoes_campo ADD COLUMN exige_validade_lacteos INTEGER NOT NULL DEFAULT 0;
