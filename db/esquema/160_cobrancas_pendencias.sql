-- =====================================================================================
-- Módulo ORGANIZAÇÃO · cobrança diária de pendências (T22): réplica de CobrancaPendencia do Base44.
-- Uma por colaborador e dia; a resposta (texto e/ou foto) é a prova de que foi tratada.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS cobrancas_pendencias (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id    TEXT NOT NULL REFERENCES colaboradores (id),
  data              TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  resumo            TEXT,
  total_pendencias  INTEGER NOT NULL DEFAULT 0 CHECK (total_pendencias >= 0),
  status            TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'EM_RESOLUCAO', 'RESOLVIDO')),
  resposta_mensagem TEXT,
  resposta_foto     TEXT,
  respondido_em     TEXT,
  respondido_por    TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_cobrancas_dia ON cobrancas_pendencias (empresa_id, colaborador_id, data) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_cobrancas_data ON cobrancas_pendencias (empresa_id, data);
