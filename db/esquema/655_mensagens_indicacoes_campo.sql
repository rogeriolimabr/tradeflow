-- Módulo CAMPO · T50e/T50f: mensagens do supervisor e indicações de treinamento (MensagemSupervisorCampo e IndicacaoTreinamentoCampo do Base44).
CREATE TABLE IF NOT EXISTS mensagens_supervisor_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  de_user_id TEXT NOT NULL, de_nome TEXT, de_email TEXT, de_tipo TEXT,
  para_user_id TEXT, para_nome TEXT, para_email TEXT, texto TEXT NOT NULL, lida_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_mensagens_supervisor_campo ON mensagens_supervisor_campo (empresa_id, acao_id);
CREATE TABLE IF NOT EXISTS indicacoes_treinamento_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  email TEXT NOT NULL, treinamento_id TEXT, treinamento_titulo TEXT NOT NULL, treinamento_link TEXT,
  indicado_por_id TEXT, indicado_por_nome TEXT, indicado_por_funcao TEXT, motivo TEXT,
  visto INTEGER NOT NULL DEFAULT 0 CHECK (visto IN (0, 1)), visto_em TEXT, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_indicacoes_treinamento_campo ON indicacoes_treinamento_campo (empresa_id, email);
