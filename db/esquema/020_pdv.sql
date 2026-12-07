-- =====================================================================================
-- Módulo PONTOS DE VENDA (TradeFlow Principal) · lojas
-- =====================================================================================

CREATE TABLE IF NOT EXISTS lojas (
  id              TEXT PRIMARY KEY,
  empresa_id      TEXT NOT NULL REFERENCES empresas (id),
  nome            TEXT NOT NULL,
  codigo          TEXT,
  rede            TEXT,
  tipo            TEXT CHECK (tipo IN ('SUPERMERCADO', 'HIPERMERCADO', 'MINIMERCADO', 'CASH_CARRY', 'QUIOSQUE', 'FARMACIA', 'POSTO_COMBUSTIVEL', 'LOJA_ESPECIALIZADA', 'OUTRO')),
  status          TEXT NOT NULL DEFAULT 'ATIVA' CHECK (status IN ('ATIVA', 'EM_RISCO', 'SEM_PRODUTO', 'SUSPENSA', 'INATIVA')),
  classificacao   TEXT CHECK (classificacao IN ('A_LIDER', 'B_FORTE', 'C_MEDIA', 'D_FRACA')),
  promotor_id     TEXT REFERENCES colaboradores (id),
  supervisor_id   TEXT REFERENCES colaboradores (id),
  meta_kz         REAL CHECK (meta_kz IS NULL OR meta_kz >= 0),
  provincia       TEXT, municipio TEXT, zona TEXT, endereco TEXT,
  latitude        REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude       REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  geofence_metros INTEGER CHECK (geofence_metros IS NULL OR geofence_metros BETWEEN 20 AND 5000),
  observacoes     TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_lojas_codigo ON lojas (empresa_id, upper(codigo)) WHERE codigo IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_lojas_nome   ON lojas (empresa_id, lower(nome));
