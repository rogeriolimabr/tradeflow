-- =====================================================================================
-- Módulo CAMPO · itens do Check Diário (T13b): réplica da entidade CheckItem do Base44.
-- Uma linha por produto verificado na visita. O estado é calculado no servidor.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS check_itens (
  id                  TEXT PRIMARY KEY,
  empresa_id          TEXT NOT NULL REFERENCES empresas (id),
  check_diario_id     TEXT NOT NULL REFERENCES checks_diarios (id),
  loja_id             TEXT REFERENCES lojas (id),
  colaborador_id      TEXT REFERENCES colaboradores (id),
  produto_id          TEXT REFERENCES produtos (id),
  produto             TEXT NOT NULL,
  ean_bipado          TEXT,
  preco               INTEGER CHECK (preco IS NULL OR (preco >= 0 AND preco <= 10000000)),
  estoque_qtd         INTEGER NOT NULL DEFAULT 0 CHECK (estoque_qtd >= 0),
  frente              INTEGER NOT NULL DEFAULT 0 CHECK (frente >= 0),
  validade            TEXT CHECK (validade IS NULL OR validade GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  status              TEXT NOT NULL DEFAULT 'ABASTECIDO' CHECK (status IN ('ABASTECIDO', 'BAIXO', 'RUPTURA_TOTAL', 'PROXIMO_VENCIMENTO', 'VENCIDO', 'OFF')),
  fora_sortido        INTEGER NOT NULL DEFAULT 0 CHECK (fora_sortido IN (0, 1)),
  descricao           TEXT,
  client_write_id     TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_check_itens_write ON check_itens (empresa_id, client_write_id) WHERE client_write_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_check_itens_produto ON check_itens (check_diario_id, produto) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_check_itens_check ON check_itens (check_diario_id);
