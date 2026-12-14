-- Módulo CAMPO · T45: contagem de stock por loja e produto (ContagemStockCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS contagens_stock_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  loja_nome TEXT NOT NULL, ponto_id TEXT REFERENCES pontos_acao (id),
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, promotora_user_id TEXT,
  produto TEXT NOT NULL, quantidade REAL NOT NULL DEFAULT 0 CHECK (quantidade >= 0), frente_un REAL NOT NULL DEFAULT 0 CHECK (frente_un >= 0),
  a_confirmar INTEGER NOT NULL DEFAULT 0 CHECK (a_confirmar IN (0, 1)), a_confirmar_motivo TEXT CHECK (a_confirmar_motivo IN ('ZERO','DECIMAL')),
  foto_uri TEXT, data TEXT NOT NULL, hora TEXT,
  origem TEXT NOT NULL DEFAULT 'PROMOTORA' CHECK (origem IN ('PEDIDO_DONO','PROMOTORA')),
  origem_foto TEXT NOT NULL DEFAULT 'CAMARA' CHECK (origem_foto IN ('CAMARA','GALERIA')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_contagens_stock_campo ON contagens_stock_campo (empresa_id, acao_id, data);
