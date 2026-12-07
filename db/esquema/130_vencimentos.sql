-- Módulo CAMPO · vencimentos (T11): produto com validade na loja (réplica de Vencimento do Base44).
-- Dias e estado são calculados pelo servidor.
CREATE TABLE IF NOT EXISTS vencimentos (
  id               TEXT PRIMARY KEY,
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),
  loja_id          TEXT REFERENCES lojas (id),
  produto_id       TEXT REFERENCES produtos (id),
  produto_nome     TEXT,
  produto_codigo   TEXT,
  lote             TEXT,
  data_validade    TEXT NOT NULL CHECK (data_validade GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  quantidade       REAL NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  dias_para_vencer INTEGER,
  status           TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'atencao_30d', 'alerta_15d', 'vencido', 'resolvido')),
  colaborador_id   TEXT REFERENCES colaboradores (id),
  anotacoes        TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (produto_id IS NOT NULL OR produto_nome IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_vencimentos_validade ON vencimentos (empresa_id, data_validade);
