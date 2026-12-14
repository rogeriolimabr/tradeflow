-- Módulo CAMPO · T44: diário do dia (RegistroDiarioCampo de diarioCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS registos_diarios (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT, data TEXT,
  acao_id TEXT REFERENCES acoes_campo (id), acao_nome TEXT, checkin_em TEXT, checkout_em TEXT,
  status TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO','FINALIZADO','SEM_CHECKOUT','FECHADO_AUTO')),
  respostas_json TEXT, conquistas TEXT, dificuldades TEXT, sugestoes TEXT, pontos_ganhos REAL NOT NULL DEFAULT 0,
  motivo_fechamento TEXT, fechado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_registos_diarios ON registos_diarios (empresa_id, colaborador_id, data);
