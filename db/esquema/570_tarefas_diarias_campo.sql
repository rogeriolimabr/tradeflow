-- Módulo CAMPO · T44: tarefas do dia (TarefaDiariaCampo de gerirTarefasDiariasCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS tarefas_diarias_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT,
  tarefa TEXT NOT NULL, prova TEXT, prazo TEXT, data TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','FEITO')), concluida_em TEXT,
  origem TEXT NOT NULL DEFAULT 'MANUAL' CHECK (origem IN ('MANUAL','ATRIBUIDA','PEDIDO_DONO')),
  criado_por_id TEXT, criado_por_nome TEXT, acao_id TEXT REFERENCES acoes_campo (id),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_tarefas_diarias_campo ON tarefas_diarias_campo (empresa_id, colaborador_id, data);
