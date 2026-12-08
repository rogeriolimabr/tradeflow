-- Módulo CAMPO · incidentes operacionais (T30): IncidenteOperacional do Base44.
CREATE TABLE IF NOT EXISTS incidentes_operacionais (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL,
  modulo TEXT NOT NULL CHECK (modulo IN ('CHECK_GONDOLA','ROTEIRO_GPS','PORTAL_CLIENTE','IMPORTACAO_DADOS','ACESSO_CLIENTE','FOTO_CAMPO','GEOLOCALIZACAO','LEGACY_ID','BLINDAGEM_QA','ONBOARDING_FLOW','OUTRO')),
  sintoma TEXT, causa_raiz TEXT, correcao_aplicada TEXT,
  nivel_risco TEXT NOT NULL DEFAULT 'ALTO' CHECK (nivel_risco IN ('CRITICO','ALTO','MEDIO','BAIXO')),
  status TEXT NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO','CORRIGIDO','CORRIGIDO_TRAVADO','REINCIDENTE')),
  num_reincidencias INTEGER NOT NULL DEFAULT 0 CHECK (num_reincidencias >= 0),
  data_deteccao TEXT, data_correcao TEXT, teste_regressao_vinculado TEXT, arquivos_corrigidos TEXT, observacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (status <> 'CORRIGIDO_TRAVADO' OR teste_regressao_vinculado IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_incidentes_operacionais ON incidentes_operacionais (empresa_id, status);
