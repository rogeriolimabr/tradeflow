-- Módulo CAMPO · T50: configuração do campo (ConfiguracaoNavegacao, ConfiguracaoSistemaCampo e LogConfiguracaoCampo do Base44).
CREATE TABLE IF NOT EXISTS configuracao_navegacao_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  chave TEXT NOT NULL, rota TEXT NOT NULL, nome_padrao TEXT, nome_exibicao TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), ordem INTEGER NOT NULL DEFAULT 0, grupo TEXT,
  apenas_admin INTEGER NOT NULL DEFAULT 0 CHECK (apenas_admin IN (0, 1)), icone TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_configuracao_navegacao_campo ON configuracao_navegacao_campo (empresa_id, chave);
CREATE TABLE IF NOT EXISTS configuracao_sistema_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  chave TEXT NOT NULL, valor TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'boolean', descricao TEXT, grupo TEXT,
  atualizado_por_id TEXT, atualizado_por_email TEXT, atualizado_por_nome TEXT, atualizado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_configuracao_sistema_campo ON configuracao_sistema_campo (empresa_id, chave);
CREATE TABLE IF NOT EXISTS log_configuracao_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  tipo TEXT NOT NULL, alvo_tipo TEXT, alvo_id TEXT, acao_id TEXT REFERENCES acoes_campo (id), resumo TEXT NOT NULL,
  antes_json TEXT, depois_json TEXT, usuario_id TEXT, usuario_email TEXT, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_log_configuracao_campo ON log_configuracao_campo (empresa_id, data_hora);
