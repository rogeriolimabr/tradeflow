-- Módulo CAMPO · Presença por ação (T42b): RegistroPresencaAcao de presencaAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS registos_presenca_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT, ponto TEXT, data_local TEXT,
  checkin_at TEXT, checkin_hora_local TEXT, checkin_lat REAL, checkin_lng REAL, foto_checkin_uri TEXT, motivo_sem_foto TEXT,
  request_id TEXT NOT NULL, checkout_at TEXT, checkout_hora_local TEXT,
  status TEXT NOT NULL DEFAULT 'CHECKIN' CHECK (status IN ('CHECKIN','CONCLUIDO','SAIU_SEM_CONCLUIR','INCOMPLETO')),
  motivo_saida TEXT, justificativa_fecho TEXT, forcado_por_nome TEXT, forcado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_registos_presenca_request ON registos_presenca_acao (empresa_id, request_id);
CREATE INDEX IF NOT EXISTS ix_registos_presenca_acao ON registos_presenca_acao (empresa_id, acao_id, data_local);
