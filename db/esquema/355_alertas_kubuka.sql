-- KUBUKA · alertas operacionais (T56b): réplica de AlertaOlive do Base44 (ruptura de stock, quarentena, etc.).
-- Estado só avança pelas ações do servidor (NOVO → LIDO → TRATADO/RESOLVIDO); nunca se apaga.
CREATE TABLE IF NOT EXISTS kubuka_alertas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('RUPTURA_STOCK','QUARENTENA_PENDENTE','OUTRO')),
  titulo TEXT NOT NULL, descricao TEXT,
  gravidade TEXT NOT NULL DEFAULT 'MEDIA' CHECK (gravidade IN ('BAIXA','MEDIA','ALTA')),
  entidade TEXT, entidade_id TEXT,
  status TEXT NOT NULL DEFAULT 'NOVO' CHECK (status IN ('NOVO','LIDO','TRATADO','RESOLVIDO')),
  tratado_por TEXT, tratado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_kubuka_alertas_entidade ON kubuka_alertas (tipo, entidade_id, status);
