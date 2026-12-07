-- =====================================================================================
-- Módulo CAMPO · ficha do Check Diário (T13): réplica parcial da entidade CheckDiario do Base44.
-- Uma ficha por visita. O resto da visita (check-in/out, GPS) vive em `visitas`.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS checks_diarios (
  id                  TEXT PRIMARY KEY,
  empresa_id          TEXT NOT NULL REFERENCES empresas (id),
  visita_id           TEXT NOT NULL REFERENCES visitas (id),
  loja_id             TEXT REFERENCES lojas (id),
  colaborador_id      TEXT REFERENCES colaboradores (id),
  data                TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  tipo_preenchimento  TEXT NOT NULL DEFAULT 'TENHO_CELULAR' CHECK (tipo_preenchimento IN ('TENHO_CELULAR', 'SEM_CELULAR_FOTO_SUPERVISOR', 'SEM_CELULAR_FICHA_PAPEL', 'SEM_INTERNET')),
  supervisor_foto_nome TEXT,
  codigo_ficha        TEXT,
  hora_manual         INTEGER NOT NULL DEFAULT 0 CHECK (hora_manual IN (0, 1)),
  hora_chegada        TEXT,
  hora_saida          TEXT,
  status_geral        TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status_geral IN ('CONCLUIDO', 'PENDENTE', 'TRANSCRITO', 'LOJA_FECHADA')),
  loja_fechada        INTEGER NOT NULL DEFAULT 0 CHECK (loja_fechada IN (0, 1)),
  motivo_fechada      TEXT,
  gerente_nome        TEXT,
  assinatura_gerente  TEXT,
  checkout_gerente_alt TEXT CHECK (checkout_gerente_alt IS NULL OR checkout_gerente_alt IN ('ASSINATURA', 'FOTO_REPOSITOR', 'JUSTIFICATIVA')),
  foto_prova          TEXT,
  foto_fachada        TEXT,
  foto_antes          TEXT,
  foto_depois         TEXT,
  foto_ponto_extra    TEXT,
  foto_concorrente    TEXT,
  motivo_nao_selo     TEXT,
  timezone_dispositivo TEXT,
  timestamp_dispositivo TEXT,
  diff_dispositivo_servidor_min INTEGER,
  observacao          TEXT,
  ideia_trade         TEXT,
  descricao           TEXT,
  client_id           TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_checks_visita ON checks_diarios (empresa_id, visita_id) WHERE arquivado = 0;
CREATE UNIQUE INDEX IF NOT EXISTS ux_checks_client ON checks_diarios (empresa_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_checks_data ON checks_diarios (empresa_id, data);
