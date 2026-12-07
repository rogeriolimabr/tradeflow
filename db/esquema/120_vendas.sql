-- =====================================================================================
-- Módulo CAMPO · vendas diárias (T10): uma linha por produto, loja e dia (réplica de VendaCampo do Base44).
-- O valor total é calculado pelo servidor. Reenvios (client_id) e o mesmo produto/loja/dia não duplicam.
-- =====================================================================================
ALTER TABLE empresas ADD COLUMN vendas_catalogo_obrigatorio INTEGER CHECK (vendas_catalogo_obrigatorio IS NULL OR vendas_catalogo_obrigatorio IN (0, 1));

CREATE TABLE IF NOT EXISTS vendas (
  id                   TEXT PRIMARY KEY,
  empresa_id           TEXT NOT NULL REFERENCES empresas (id),
  data                 TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  loja_id              TEXT NOT NULL REFERENCES lojas (id),
  produto_id           TEXT REFERENCES produtos (id),
  produto_nome         TEXT,
  quantidade           REAL NOT NULL CHECK (quantidade > 0),
  preco_unitario_kz    REAL NOT NULL CHECK (preco_unitario_kz >= 0),
  valor_total_kz       REAL NOT NULL CHECK (valor_total_kz >= 0 AND valor_total_kz <= 10000000),
  colaborador_id       TEXT REFERENCES colaboradores (id),
  observacao           TEXT,
  motivo_excecao_admin TEXT,
  estado_validacao     TEXT NOT NULL DEFAULT 'DECLARADA' CHECK (estado_validacao IN ('DECLARADA', 'REVISTA')),
  client_id            TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (produto_id IS NOT NULL OR produto_nome IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_vendas_client ON vendas (empresa_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_vendas_dia ON vendas (empresa_id, data, loja_id, produto_id) WHERE produto_id IS NOT NULL AND arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_vendas_data ON vendas (empresa_id, data);
