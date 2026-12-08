-- QUERO · demandas (T71b): visibilidade (pública ou só convidados) e lista de convidados, como no app Demanda do Base44.
ALTER TABLE quero_demandas ADD COLUMN visibilidade TEXT DEFAULT 'PUBLICA' CHECK (visibilidade IN ('PUBLICA','CONVIDADOS'));
ALTER TABLE quero_demandas ADD COLUMN convidados TEXT;
