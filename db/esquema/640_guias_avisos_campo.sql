-- Módulo CAMPO · T50: avisos, exposições de guias e registo de erros (AvisoCampo, ExposicaoGuiaCampo e SystemErrorLogCampo do Base44).
CREATE TABLE IF NOT EXISTS avisos_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, mensagem TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'info' CHECK (tipo IN ('info','alerta','urgente','sucesso','promocao','destaque')),
  publico_alvo TEXT NOT NULL DEFAULT 'TODOS' CHECK (publico_alvo IN ('TODOS','PROMOTORAS','SUPERVISORES','COORDENADORES','CLIENTE')),
  acao_id TEXT, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), fixado INTEGER NOT NULL DEFAULT 0 CHECK (fixado IN (0, 1)),
  destaque INTEGER NOT NULL DEFAULT 0 CHECK (destaque IN (0, 1)), exibe_de TEXT, exibe_ate TEXT, criado_por_nome TEXT, criado_por_email TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_avisos_campo ON avisos_campo (empresa_id, ativo);
CREATE TABLE IF NOT EXISTS exposicoes_guia_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  user_id TEXT NOT NULL, email TEXT, semana_iso TEXT NOT NULL, item_id TEXT NOT NULL, item_titulo TEXT,
  origem TEXT NOT NULL DEFAULT 'AUTO' CHECK (origem IN ('AUTO','MANUAL','SUPORTE')), data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_exposicoes_guia_campo ON exposicoes_guia_campo (empresa_id, user_id, semana_iso, item_id);
CREATE TABLE IF NOT EXISTS erros_sistema_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  data_hora TEXT NOT NULL, rota TEXT, modulo TEXT NOT NULL DEFAULT 'outros' CHECK (modulo IN ('ponto_diario','presenca','midia','gps','validacao_hora','validacao_posse','acesso','outros')),
  acao TEXT, user_id TEXT, email TEXT, funcao TEXT, empresa_nome TEXT, acao_id TEXT, ponto_id TEXT, entidade_alvo TEXT,
  operacao TEXT NOT NULL DEFAULT 'outros' CHECK (operacao IN ('leitura','criacao','atualizacao','upload','validacao','gps','outros')),
  codigo_http INTEGER NOT NULL DEFAULT 0, codigo_erro TEXT, mensagem TEXT NOT NULL, corpo_pedido TEXT, resposta_servidor TEXT, campo_rejeitado TEXT, request_id TEXT,
  origem TEXT NOT NULL DEFAULT 'ONLINE' CHECK (origem IN ('ONLINE','OFFLINE')), duracao_ms INTEGER NOT NULL DEFAULT 0,
  tipo_erro TEXT NOT NULL DEFAULT 'SISTEMA' CHECK (tipo_erro IN ('USUARIO','SISTEMA')), resolvido INTEGER NOT NULL DEFAULT 0 CHECK (resolvido IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_erros_sistema_campo ON erros_sistema_campo (empresa_id, data_hora);
