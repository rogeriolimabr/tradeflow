-- CRM · tarefas de prospeção e classificação de visitas (T62c): réplica de Visita(tipo PROSPECCAO) e ClassificacaoVisita (classificarVisitaOlive).
CREATE TABLE IF NOT EXISTS crm_tarefas_prospeccao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  cliente_id TEXT NOT NULL REFERENCES crm_clientes (id), cliente_nome TEXT,
  vendedor_user_id TEXT, vendedor_nome TEXT, data TEXT,
  status TEXT NOT NULL DEFAULT 'PLANEADA' CHECK (status IN ('PLANEADA','EM_ROTA','CHECKIN','CONCLUIDA','REAGENDADA','NAO_LOCALIZADA','CANCELADA')),
  objetivo TEXT, resultado TEXT, proxima_acao TEXT, observacoes TEXT,
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_tarefas_prospeccao_vendedor ON crm_tarefas_prospeccao (empresa_id, vendedor_user_id, status);
CREATE TABLE IF NOT EXISTS crm_classificacoes_visita (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  tarefa_id TEXT NOT NULL REFERENCES crm_tarefas_prospeccao (id),
  cliente_id TEXT REFERENCES crm_clientes (id), cliente_nome TEXT, vendedor_user_id TEXT,
  categoria TEXT NOT NULL DEFAULT 'NEUTRO' CHECK (categoria IN ('MUITO_POSITIVO','POSITIVO','NEUTRO','NEGATIVO','SEM_INTERESSE')),
  score INTEGER NOT NULL DEFAULT 50 CHECK (score BETWEEN 0 AND 100),
  resumo TEXT, acoes_json TEXT, classificada_por TEXT, classificada_em TEXT,
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_classificacoes_visita_tarefa ON crm_classificacoes_visita (tarefa_id);
