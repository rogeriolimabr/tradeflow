-- Módulo CAMPO · T44: observações de campo (ObservacaoCampo de gerirObservacoesCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS observacoes_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  tipo TEXT NOT NULL DEFAULT 'OBSERVACAO_OPERACIONAL' CHECK (tipo IN ('JUSTIFICATIVA_FALTA','OBSERVACAO_OPERACIONAL','VERIFICACAO_CLIENTE','OUTRO')),
  referencia_tipo TEXT NOT NULL DEFAULT 'DIA' CHECK (referencia_tipo IN ('PRESENCA','DIA','LOJA','PROMOTORA','ACAO','TROCA')),
  referencia_id TEXT, referencia_label TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), colaborador_nome TEXT, loja_nome TEXT,
  data TEXT, texto TEXT NOT NULL, anexos TEXT,
  autor_id TEXT, autor_nome TEXT, visivel_cliente INTEGER NOT NULL DEFAULT 1 CHECK (visivel_cliente IN (0, 1)), data_hora TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_observacoes_campo ON observacoes_campo (empresa_id, acao_id, data);
