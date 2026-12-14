-- Módulo CAMPO · T50: playbook de execução por ação (PlaybookExecucao do Base44).
CREATE TABLE IF NOT EXISTS playbooks_execucao_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), cliente_nome TEXT, marca TEXT, resumo TEXT,
  portfolio TEXT NOT NULL DEFAULT '[]', direcionamento_qualidade TEXT NOT NULL DEFAULT '[]',
  composicao_execucao TEXT NOT NULL DEFAULT '[]', argumentos_venda TEXT NOT NULL DEFAULT '[]',
  checklist_qualidade TEXT NOT NULL DEFAULT '[]',
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_playbooks_execucao_campo ON playbooks_execucao_campo (empresa_id, acao_id);
