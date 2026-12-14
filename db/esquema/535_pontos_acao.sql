-- Módulo CAMPO · T42i: pontos (lojas) das ações e a ligação ação↔ponto (réplica de PontoAcao e AcaoPonto do Base44).
CREATE TABLE IF NOT EXISTS pontos_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, codigo TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'LOJA' CHECK (tipo IN ('LOJA','OUTRO')),
  cidade TEXT, endereco TEXT, latitude REAL, longitude REAL,
  gps_confirmado INTEGER NOT NULL DEFAULT 0 CHECK (gps_confirmado IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','INATIVO')), observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_pontos_acao_codigo ON pontos_acao (empresa_id, codigo) WHERE arquivado = 0;
CREATE TABLE IF NOT EXISTS acao_pontos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), ponto_id TEXT NOT NULL REFERENCES pontos_acao (id), ponto_nome TEXT,
  status TEXT NOT NULL DEFAULT 'PLANEADO' CHECK (status IN ('PLANEADO','ATIVO','CONCLUIDO','CANCELADO')),
  promotora_id TEXT, promotora_nome TEXT, supervisor_id TEXT, supervisor_nome TEXT,
  horario_inicio TEXT, horario_fim TEXT, data_inicio TEXT, data_fim TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_acao_pontos_par ON acao_pontos (empresa_id, acao_id, ponto_id) WHERE arquivado = 0;
