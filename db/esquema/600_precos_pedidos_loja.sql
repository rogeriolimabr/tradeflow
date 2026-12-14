-- Módulo CAMPO · T45: preço por loja e produto (PrecoLojaCampo) e pedidos de reposição (PedidoReposicaoLoja) do Base44, app Campo.
CREATE TABLE IF NOT EXISTS precos_loja_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), loja TEXT NOT NULL, produto_id TEXT NOT NULL, ean TEXT, produto_nome TEXT,
  preco_nosso REAL NOT NULL DEFAULT 0 CHECK (preco_nosso >= 0), preco_concorrente REAL NOT NULL DEFAULT 0 CHECK (preco_concorrente >= 0), marca_concorrente TEXT,
  origem TEXT NOT NULL DEFAULT 'confirmado' CHECK (origem IN ('confirmado','estimado','editado')), motivo TEXT,
  atualizado_por_id TEXT, atualizado_por_nome TEXT, atualizado_por_em TEXT, data TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, acao_id, loja, produto_id)
);
CREATE TABLE IF NOT EXISTS pedidos_reposicao_loja (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, ponto TEXT NOT NULL, produto_id TEXT, produto_nome TEXT NOT NULL,
  unidade TEXT NOT NULL DEFAULT 'UN', quantidade REAL NOT NULL DEFAULT 1 CHECK (quantidade > 0), motivo TEXT, cobertura_dias REAL,
  status TEXT NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO','ATENDIDO','CANCELADO')),
  solicitado_por_nome TEXT, solicitado_por_user_id TEXT, data TEXT, atendido_por_nome TEXT, atendido_em TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_reposicao_loja ON pedidos_reposicao_loja (empresa_id, acao_id, status);
