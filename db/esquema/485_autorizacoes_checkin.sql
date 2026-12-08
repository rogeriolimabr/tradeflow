-- Módulo CAMPO · Autorizações de check-in e de saída antecipada (T42a): AutorizacaoCheckinCampo de presencaAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS autorizacoes_checkin (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  tipo TEXT NOT NULL DEFAULT 'CHECKIN_FORA_HORARIO' CHECK (tipo IN ('CHECKIN_FORA_HORARIO','SAIDA_ANTECIPADA')),
  visita_id TEXT, colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT, ponto TEXT,
  data TEXT NOT NULL, hora_tentativa TEXT, janela_esperada TEXT, horario_largar TEXT, motivo TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','RECUSADO')),
  decidido_por_id TEXT, decidido_por_nome TEXT, decidido_em TEXT, motivo_decisao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_autorizacoes_checkin ON autorizacoes_checkin (empresa_id, status, data);
