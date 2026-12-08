-- Check diário (T13c): score, rupturas e duração calculados no servidor a partir dos itens.
ALTER TABLE checks_diarios ADD COLUMN score_visita INTEGER CHECK (score_visita IS NULL OR (score_visita BETWEEN 0 AND 100));
ALTER TABLE checks_diarios ADD COLUMN rupturas INTEGER CHECK (rupturas IS NULL OR rupturas >= 0);
ALTER TABLE checks_diarios ADD COLUMN duracao_minutos INTEGER CHECK (duracao_minutos IS NULL OR duracao_minutos >= 0);
