-- Módulo ORGANIZAÇÃO · T33: Botão do Pânico (PanicRequest do Base44). Valor cobrado, bónus, gerente e estado inicial vêm do servidor.
CREATE TABLE IF NOT EXISTS pedidos_panico (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  loja_id TEXT, loja_nome TEXT NOT NULL, cliente_id TEXT REFERENCES empresas (id), cliente_nome TEXT,
  produto TEXT NOT NULL, descricao TEXT, photo_url TEXT NOT NULL, photo_after_url TEXT,
  manager_id TEXT, manager_name TEXT, manager_phone TEXT,
  status TEXT NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','atribuido','em_curso','resolvido','cancelado')),
  assigned_promoter_id TEXT REFERENCES colaboradores (id), assigned_promoter_name TEXT,
  price_charged INTEGER NOT NULL DEFAULT 15000, promoter_bonus INTEGER NOT NULL DEFAULT 5000,
  gps_lat REAL, gps_lng REAL, before_percent REAL NOT NULL DEFAULT 40, after_percent REAL, resultado_kz INTEGER, notes TEXT, resolved_at TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_panico ON pedidos_panico (empresa_id, status, criado_em);
