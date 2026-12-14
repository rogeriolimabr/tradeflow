-- Módulo CAMPO · T51: TV TradeFlow (CanalTVTradeFlow, ConteudoTVCowbell e AnuncioTVCowbell do Base44, app Campo).
CREATE TABLE IF NOT EXISTS canais_tv (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, logo_url TEXT, cor_principal TEXT, cor_destaque TEXT, imagem_fundo_url TEXT, tipografia TEXT,
  acao_id TEXT REFERENCES acoes_campo (id), acao_nome TEXT, ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), institucional INTEGER NOT NULL DEFAULT 0 CHECK (institucional IN (0, 1)),
  card_melhor_mes INTEGER NOT NULL DEFAULT 0 CHECK (card_melhor_mes IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_canais_tv ON canais_tv (empresa_id, nome);
CREATE TABLE IF NOT EXISTS conteudos_tv (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  canal TEXT, categoria TEXT NOT NULL, titulo TEXT, descricao TEXT,
  url_video TEXT, url_poster TEXT, url_audio TEXT, url_documento TEXT, link_externo TEXT, duracao INTEGER NOT NULL DEFAULT 0,
  produto_nome TEXT, produto_formula TEXT, produto_vantagens_json TEXT,
  acao_id TEXT REFERENCES acoes_campo (id), acao_nome TEXT, ordem INTEGER NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), destaque INTEGER NOT NULL DEFAULT 0 CHECK (destaque IN (0, 1)),
  pendente_aprovacao INTEGER NOT NULL DEFAULT 0 CHECK (pendente_aprovacao IN (0, 1)),
  origem_video TEXT NOT NULL DEFAULT 'ADMIN', criado_por_id TEXT, criado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_conteudos_tv ON conteudos_tv (empresa_id, canal);
CREATE TABLE IF NOT EXISTS anuncios_tv (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, mensagem TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'info',
  url_imagem TEXT, url_video TEXT, url_audio TEXT, link TEXT, institucional INTEGER NOT NULL DEFAULT 0 CHECK (institucional IN (0, 1)),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), destaque INTEGER NOT NULL DEFAULT 0 CHECK (destaque IN (0, 1)),
  ordem INTEGER NOT NULL DEFAULT 0, exibe_de TEXT, exibe_ate TEXT, criado_por_id TEXT, criado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_anuncios_tv ON anuncios_tv (empresa_id, ativo);
