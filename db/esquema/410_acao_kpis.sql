-- Módulo CAMPO · KPIs da ação (T17g): réplica de Acao.kpis (lista de nome, meta, atual, unidade), guardada em JSON.
ALTER TABLE acoes_campo ADD COLUMN kpis TEXT NOT NULL DEFAULT '[]';
