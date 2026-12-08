-- Módulo CAMPO · fila de atribuições a confirmar (T13m): loja fora do histórico da pessoa (AtribuicaoConfirmar do Base44).
CREATE TABLE IF NOT EXISTS atribuicoes_confirmar (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id    TEXT NOT NULL REFERENCES colaboradores (id),
  loja_id           TEXT REFERENCES lojas (id),
  loja_nome         TEXT,
  modulo            TEXT NOT NULL DEFAULT 'CHECKIN' CHECK (modulo IN ('CHECKIN','VENDA','PRECO','PESQUISA')),
  registro_id       TEXT NOT NULL,
  data              TEXT CHECK (data IS NULL OR data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  status            TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','CONFIRMADA','CORRIGIDA')),
  acao_tomada       TEXT CHECK (acao_tomada IS NULL OR acao_tomada IN ('ATRIBUIR_LOJA_PESSOA','MANTER_SEM_ATRIBUICAO','CORRIGIR_REGISTO')),
  confirmado_por    TEXT,
  confirmado_em     TEXT,
  nota              TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_atribuicoes_confirmar_registo ON atribuicoes_confirmar (empresa_id, modulo, registro_id) WHERE arquivado = 0;
