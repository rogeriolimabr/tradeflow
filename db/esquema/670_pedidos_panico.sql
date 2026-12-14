-- Módulo ORGANIZAÇÃO · T33h: Botão do Pânico (PanicRequest do Base44): gôndola vazia, promotor no local em 2 h.
CREATE TABLE IF NOT EXISTS pedidos_panico (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  loja_nome TEXT NOT NULL, produto TEXT NOT NULL, descricao TEXT, foto_url TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'novo' CHECK (estado IN ('novo','atribuido','em_curso','resolvido','cancelado')),
  preco_kz INTEGER NOT NULL DEFAULT 15000, bonus_promotor_kz INTEGER NOT NULL DEFAULT 5000,
  gps_lat REAL, gps_lng REAL, antes_pct INTEGER NOT NULL DEFAULT 40, depois_pct INTEGER, resultado_kz INTEGER,
  solicitante_id TEXT, solicitante_nome TEXT, solicitante_telefone TEXT, promotor_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_panico ON pedidos_panico (empresa_id, estado);
