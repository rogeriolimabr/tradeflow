-- Módulo CAMPO · T42z: presença diária do supervisor/coordenador (PresencaSupervisorCampo de presencaSupervisorCampo do Base44).
CREATE TABLE IF NOT EXISTS presencas_supervisor_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT, data TEXT NOT NULL,
  checkin_hora TEXT, checkin_loja TEXT, checkin_lat REAL, checkin_lng REAL, checkin_em TEXT,
  checkout_hora TEXT, checkout_loja TEXT, checkout_lat REAL, checkout_lng REAL, checkout_em TEXT,
  pendencias_json TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_presencas_supervisor_campo ON presencas_supervisor_campo (empresa_id, colaborador_id, data);
