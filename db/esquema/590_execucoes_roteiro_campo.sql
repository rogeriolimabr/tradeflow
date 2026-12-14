-- Módulo CAMPO · T44: execução dos passos do roteiro da ação (ExecucaoRoteiroCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS execucoes_roteiro_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), roteiro_item_id TEXT NOT NULL, roteiro_titulo TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), pessoa_nome TEXT,
  resposta TEXT, resposta_opcao TEXT, resposta_numero REAL, resposta_lista TEXT,
  concluido INTEGER NOT NULL DEFAULT 0 CHECK (concluido IN (0, 1)), pontos_ganhos REAL NOT NULL DEFAULT 0,
  evidencia_foto_id TEXT REFERENCES fotos_acao (id), iniciado_em TEXT, concluido_em TEXT,
  request_id TEXT NOT NULL, origem TEXT NOT NULL DEFAULT 'ONLINE' CHECK (origem IN ('ONLINE','OFFLINE')),
  corrigido INTEGER NOT NULL DEFAULT 0 CHECK (corrigido IN (0, 1)), corrigido_em TEXT, corrigido_por_nome TEXT, motivo_correcao TEXT, valor_anterior TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, request_id)
);
CREATE INDEX IF NOT EXISTS ix_execucoes_roteiro_campo ON execucoes_roteiro_campo (empresa_id, acao_id, colaborador_id);
