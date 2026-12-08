-- KUBUKA · rastreadores (T63a): réplica de Rastreador do Base44 (IMEI único, uma viatura por rastreador).
CREATE TABLE IF NOT EXISTS kubuka_rastreadores (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  imei TEXT NOT NULL, modelo TEXT NOT NULL, marca TEXT, viatura_id TEXT,
  estado TEXT NOT NULL DEFAULT 'ONLINE' CHECK (estado IN ('ONLINE','OFFLINE','SEM_SINAL','BATERIA_BAIXA')),
  ultima_comunicacao TEXT, bateria REAL CHECK (bateria IS NULL OR (bateria >= 0 AND bateria <= 100)),
  operadora TEXT CHECK (operadora IS NULL OR operadora IN ('UNITEL','MOVICEL','AFRICELL')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_rastreadores_imei ON kubuka_rastreadores (imei);
CREATE INDEX IF NOT EXISTS ix_kubuka_rastreadores_viatura ON kubuka_rastreadores (viatura_id);
