-- Módulo CAMPO · feedback do consumidor obrigatório por ação (T46): réplica de Acao.pesquisa_consumidor_obrigatoria.
ALTER TABLE acoes_campo ADD COLUMN pesquisa_consumidor_obrigatoria INTEGER NOT NULL DEFAULT 0;
