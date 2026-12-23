-- Módulo CAMPO · idade e género obrigatórios na pesquisa do consumidor, por ação (T46m): réplica de
-- Acao.pesquisa_consumidor_exige_idade / pesquisa_consumidor_exige_genero.
ALTER TABLE acoes_campo ADD COLUMN pesquisa_consumidor_exige_idade INTEGER NOT NULL DEFAULT 0;
ALTER TABLE acoes_campo ADD COLUMN pesquisa_consumidor_exige_genero INTEGER NOT NULL DEFAULT 0;
