-- KUBUKA · retorno de mercadoria recusada (T57b): réplica de RetornoMercadoria/entregaOlive do Base44.
-- Quantidades e estado só avançam pelas ações do servidor (receber, inspecionar); nunca se apaga.
CREATE TABLE IF NOT EXISTS kubuka_retornos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  entrega_id TEXT NOT NULL, quantidade REAL NOT NULL CHECK (quantidade > 0),
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','RECEBIDA_PARCIAL','RECEBIDA','ANULADA')),
  ambiente TEXT NOT NULL DEFAULT 'real' CHECK (ambiente IN ('real','teste')),
  rececao_quantidade REAL, rececao_condicao TEXT,
  quantidade_recebida REAL NOT NULL DEFAULT 0, quantidade_disponibilizada_un REAL NOT NULL DEFAULT 0,
  quantidade_retida_un REAL NOT NULL DEFAULT 0, quantidade_liberada_un REAL NOT NULL DEFAULT 0,
  condicao TEXT, responsabilidade_status TEXT NOT NULL DEFAULT 'POR_ATRIBUIR' CHECK (responsabilidade_status IN ('ATRIBUIDA','POR_ATRIBUIR')),
  responsavel_user_id TEXT,
  inspecao_condicao TEXT, inspecao_conforme REAL,
  condicao_inspecionada TEXT, quantidade_conforme_inspecionada REAL NOT NULL DEFAULT 0, inspecionada_em TEXT, inspetor_user_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_kubuka_retornos_entrega ON kubuka_retornos (entrega_id, status);
