-- TV TradeFlow: curtidas (CurtidaTVCowbell) e sessões (SessaoTVTradeFlow).
CREATE TABLE IF NOT EXISTS curtidas_tv (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  conteudo_id TEXT NOT NULL REFERENCES conteudos_tv (id), categoria TEXT,
  user_id TEXT NOT NULL, user_nome TEXT, user_email TEXT, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_curtidas_tv ON curtidas_tv (empresa_id, conteudo_id, user_id);
CREATE TABLE IF NOT EXISTS sessoes_tv (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  session_id TEXT NOT NULL, user_id TEXT NOT NULL, user_nome TEXT, user_email TEXT, user_role TEXT, canal TEXT,
  entrou_em TEXT NOT NULL, ultimo_sinal_em TEXT NOT NULL, saiu_em TEXT,
  status TEXT NOT NULL DEFAULT 'ATIVA', duracao_segundos INTEGER NOT NULL DEFAULT 0,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_sessoes_tv ON sessoes_tv (empresa_id, user_id, session_id);
