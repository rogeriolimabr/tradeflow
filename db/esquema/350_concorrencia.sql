-- Módulo CAMPO · concorrência (T16b): ProdutoConcorrente e PrecoConcorrenteLoja do Base44.
CREATE TABLE IF NOT EXISTS produtos_concorrentes (
  id            TEXT PRIMARY KEY,
  empresa_id    TEXT NOT NULL REFERENCES empresas (id),
  nome          TEXT NOT NULL,
  marca         TEXT,
  fabricante    TEXT,
  categoria     TEXT,
  subcategoria  TEXT,
  ean           TEXT,
  sku           TEXT,
  embalagem     TEXT,
  peso_volume   TEXT,
  observacao    TEXT,
  forcar_novo   INTEGER CHECK (forcar_novo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS precos_concorrente_loja (
  id                       TEXT PRIMARY KEY,
  empresa_id               TEXT NOT NULL REFERENCES empresas (id),
  loja_id                  TEXT NOT NULL REFERENCES lojas (id),
  produto_concorrente_id   TEXT NOT NULL REFERENCES produtos_concorrentes (id),
  produto_concorrente_nome TEXT,
  marca                    TEXT,
  peso_volume              TEXT,
  subcategoria             TEXT,
  preco                    REAL CHECK (preco > 0),
  nao_tem_na_loja          INTEGER NOT NULL DEFAULT 0 CHECK (nao_tem_na_loja IN (0, 1)),
  motivo_alteracao         TEXT CHECK (motivo_alteracao IN ('promocao', 'aumento_fornecedor', 'correcao_erro', 'outro')),
  confirmar                INTEGER CHECK (confirmar IN (0, 1)),
  usuario_id               TEXT,
  usuario_nome             TEXT,
  observado_em             TEXT,
  confirmado_em            TEXT,
  historico                TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_precos_conc_loja_produto ON precos_concorrente_loja (empresa_id, loja_id, produto_concorrente_id) WHERE arquivado = 0;
