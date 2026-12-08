-- Módulo CAMPO · Presença por ação, check-in e check-out (T42b): RegistroPresencaAcao de presencaAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS presencas_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT, ponto TEXT,
  data TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CHECKIN' CHECK (status IN ('CHECKIN','CONCLUIDO','SAIU_SEM_CONCLUIR','INCOMPLETO','SAIDA_ANTECIPADA')),
  checkin_em TEXT, checkin_lat REAL, checkin_lng REAL, request_id_checkin TEXT,
  checkout_em TEXT, checkout_lat REAL, checkout_lng REAL, request_id_checkout TEXT,
  checkout_com_pendencias INTEGER NOT NULL DEFAULT 0 CHECK (checkout_com_pendencias IN (0, 1)), pendencias_checkout TEXT,
  motivo_saida TEXT, saida_antecipada INTEGER NOT NULL DEFAULT 0 CHECK (saida_antecipada IN (0, 1)),
  autorizado_por_id TEXT, autorizado_por_nome TEXT, autorizado_em TEXT,
  forcado_por_id TEXT, forcado_por_nome TEXT, forcado_em TEXT, justificativa_fecho TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_presencas_acao_dia ON presencas_acao (empresa_id, acao_id, colaborador_id, data) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_presencas_acao ON presencas_acao (empresa_id, data, status);
