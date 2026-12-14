-- Módulo CAMPO · T47: selos de conquista (SeloConquistaCampo) e eventos de performance (EventoPerformanceCampo) do Base44, app Campo.
CREATE TABLE IF NOT EXISTS selos_conquista_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  selo_codigo TEXT NOT NULL, selo_nome TEXT, escopo TEXT NOT NULL CHECK (escopo IN ('PROMOTOR','LOJA')),
  referencia_id TEXT NOT NULL, referencia_nome TEXT, colaborador_id TEXT REFERENCES colaboradores (id), acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  periodo_key TEXT NOT NULL, pontos INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'APROVADO' CHECK (estado IN ('APROVADO','PENDENTE','RECUSADO')),
  prova_url TEXT, prova_loja TEXT, prova_descricao TEXT, conquistado_em TEXT, decidido_por_nome TEXT, decidido_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, selo_codigo, escopo, referencia_id, acao_id, periodo_key)
);
CREATE TABLE IF NOT EXISTS eventos_performance_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), pessoa_nome TEXT, acao_id TEXT REFERENCES acoes_campo (id),
  tipo TEXT NOT NULL, pontos INTEGER NOT NULL DEFAULT 0 CHECK (pontos BETWEEN -1000 AND 1000), motivo TEXT, origem_id TEXT,
  chave_idempotencia TEXT NOT NULL, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, colaborador_id, chave_idempotencia)
);
CREATE INDEX IF NOT EXISTS ix_eventos_performance ON eventos_performance_campo (empresa_id, colaborador_id);
