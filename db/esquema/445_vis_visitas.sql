-- Módulo CAMPO · visitas de Visibilidade PDV (T38): Vis_Visita e visCheckInOut do Base44.
CREATE TABLE IF NOT EXISTS vis_visitas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  data TEXT, loja_id TEXT NOT NULL REFERENCES lojas (id), colaborador_id TEXT REFERENCES colaboradores (id),
  status TEXT CHECK (status IS NULL OR status IN ('CHECKIN_FEITO','CHECKOUT_FEITO','SEM_REFERENCIA_GPS','FORA_DO_RAIO','CANCELADA')),
  checkin_em TEXT, checkin_lat REAL, checkin_lng REAL, checkin_precisao_m REAL,
  checkout_em TEXT, checkout_lat REAL, checkout_lng REAL,
  confirmado_checkout INTEGER NOT NULL DEFAULT 0 CHECK (confirmado_checkout IN (0, 1)),
  distancia_loja_m INTEGER, distancia_checkout_m INTEGER,
  loja_sem_referencia INTEGER CHECK (loja_sem_referencia IS NULL OR loja_sem_referencia IN (0, 1)), motivo_sem_referencia TEXT,
  fora_do_raio INTEGER CHECK (fora_do_raio IS NULL OR fora_do_raio IN (0, 1)), raio_configurado_m INTEGER,
  dispositivo_em TEXT, diff_dispositivo_servidor_min INTEGER, observacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_vis_visitas ON vis_visitas (empresa_id, data);
