-- Módulo CAMPO · T44h: `pontuacao_ativa` da ação (réplica de Acao.pontuacao_ativa do Base44). Ligada por omissão; desligada, o roteiro não dá pontos nem bónus.
ALTER TABLE acoes_campo ADD COLUMN pontuacao_ativa INTEGER NOT NULL DEFAULT 1 CHECK (pontuacao_ativa IN (0, 1));
