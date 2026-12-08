-- =====================================================================================
-- Módulo ORGANIZAÇÃO · contratos (T20): réplica de Contrato do Base44 (global, só admin).
-- =====================================================================================
CREATE TABLE IF NOT EXISTS contratos (
  id TEXT PRIMARY KEY,
  numero TEXT NOT NULL, cliente_id TEXT NOT NULL REFERENCES empresas (id), cliente_nome TEXT,
  pacote TEXT NOT NULL DEFAULT 'START' CHECK (pacote IN ('START','PRO','FULL','PERSONALIZADO','CONVIDADO')),
  num_utilizadores INTEGER DEFAULT 5 CHECK (num_utilizadores >= 0),
  valor_mensal INTEGER NOT NULL DEFAULT 0 CHECK (valor_mensal >= 0),
  valor_implantacao INTEGER DEFAULT 0 CHECK (valor_implantacao >= 0),
  duracao_meses INTEGER DEFAULT 12 CHECK (duracao_meses BETWEEN 1 AND 120),
  gratis_dias INTEGER DEFAULT 0 CHECK (gratis_dias BETWEEN 0 AND 90),
  desconto_percentagem INTEGER DEFAULT 0 CHECK (desconto_percentagem BETWEEN 0 AND 100),
  valor_mensal_com_desconto INTEGER DEFAULT 0,
  iva_percentagem INTEGER DEFAULT 14 CHECK (iva_percentagem BETWEEN 0 AND 100),
  retencao_percentagem INTEGER DEFAULT 0 CHECK (retencao_percentagem BETWEEN 0 AND 100),
  data_inicio TEXT, data_fim TEXT,
  status TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO','PENDENTE_PAGAMENTO','ATIVO','SUSPENSO','ENCERRADO','CONVIDADO')),
  valor_itens_kz INTEGER DEFAULT 0, valor_total_kz INTEGER DEFAULT 0, valor_iva_kz INTEGER DEFAULT 0, valor_retencao_kz INTEGER DEFAULT 0, valor_liquido_kz INTEGER DEFAULT 0,
  clausulas TEXT, observacao TEXT, assinatura_cliente_url TEXT, assinado_em TEXT, assinado_por TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_contratos_numero ON contratos (numero) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_contratos_cliente ON contratos (cliente_id);
CREATE TABLE IF NOT EXISTS contrato_itens (
  id TEXT PRIMARY KEY,
  contrato_id TEXT NOT NULL REFERENCES contratos (id), servico_id TEXT, descricao TEXT NOT NULL, modulo TEXT,
  quantidade INTEGER NOT NULL DEFAULT 1 CHECK (quantidade >= 1), valor INTEGER NOT NULL DEFAULT 0 CHECK (valor >= 0),
  valor_total INTEGER NOT NULL DEFAULT 0, chave_unica TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_contrato_itens_chave ON contrato_itens (chave_unica) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_contrato_itens_contrato ON contrato_itens (contrato_id);
