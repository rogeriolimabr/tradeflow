-- =====================================================================================
-- Módulo CAMPO · reabastecimento e conquista de espaço (T12): réplica da entidade Reabastecimento do Base44.
-- Uma linha por produto reposto na loja. Reenvios (client_id = operacao_id do Base44) não duplicam.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS reabastecimentos (
  id                  TEXT PRIMARY KEY,
  empresa_id          TEXT NOT NULL REFERENCES empresas (id),
  visita_id           TEXT REFERENCES visitas (id),
  loja_id             TEXT NOT NULL REFERENCES lojas (id),
  produto_id          TEXT NOT NULL REFERENCES produtos (id),
  colaborador_id      TEXT REFERENCES colaboradores (id),
  data                TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  hora                TEXT,
  quantidade_reposta  REAL NOT NULL CHECK (quantidade_reposta > 0),
  estoque_total       REAL CHECK (estoque_total IS NULL OR (estoque_total >= 0 AND estoque_total <= 500)),
  frente_gondola      REAL CHECK (frente_gondola IS NULL OR (frente_gondola >= 0 AND frente_gondola <= 500)),
  prateleiras         REAL CHECK (prateleiras IS NULL OR (prateleiras >= 0 AND prateleiras <= 500)),
  tipo_operacao       TEXT NOT NULL DEFAULT 'REABASTECIMENTO' CHECK (tipo_operacao IN ('REABASTECIMENTO', 'CONQUISTA_ESPACO')),
  tipo_registro       TEXT NOT NULL DEFAULT 'MANUAL' CHECK (tipo_registro IN ('MANUAL', 'BARRAS')),
  foto_antes          TEXT,
  foto_depois         TEXT,
  conquista_confirmada INTEGER CHECK (conquista_confirmada IS NULL OR conquista_confirmada IN (0, 1)),
  observacao          TEXT,
  client_id           TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_reabast_client ON reabastecimentos (empresa_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_reabast_data ON reabastecimentos (empresa_id, data);
CREATE INDEX IF NOT EXISTS ix_reabast_visita ON reabastecimentos (visita_id);
