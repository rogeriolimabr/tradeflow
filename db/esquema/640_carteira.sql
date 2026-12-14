-- Módulo ORGANIZAÇÃO · T33b: carteira pré-paga do cliente (Wallet/Transaction do Base44). Global, só admin; saldo e estado só do servidor. O saldo pode ser negativo.
CREATE TABLE IF NOT EXISTS carteiras_cliente (
  id TEXT PRIMARY KEY, cliente_id TEXT NOT NULL REFERENCES empresas (id), cliente_nome TEXT,
  saldo_kz INTEGER NOT NULL DEFAULT 0, taxa_diaria_kz INTEGER NOT NULL DEFAULT 0 CHECK (taxa_diaria_kz >= 0), valor_mensal_kz INTEGER NOT NULL DEFAULT 0 CHECK (valor_mensal_kz >= 0),
  dias_restantes INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL DEFAULT 'bloqueado' CHECK (estado IN ('ativo','aviso','bloqueado')),
  ultima_recarga_em TEXT, ultima_recarga_kz INTEGER NOT NULL DEFAULT 0 CHECK (ultima_recarga_kz >= 0),
  total_recarregado_kz INTEGER NOT NULL DEFAULT 0 CHECK (total_recarregado_kz >= 0), total_debitado_kz INTEGER NOT NULL DEFAULT 0 CHECK (total_debitado_kz >= 0),
  descricao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_carteiras_cliente ON carteiras_cliente (cliente_id);
CREATE TABLE IF NOT EXISTS transacoes_carteira (
  id TEXT PRIMARY KEY, carteira_id TEXT NOT NULL REFERENCES carteiras_cliente (id), cliente_id TEXT, cliente_nome TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('RECARGA','DEBITO_DIARIO')),
  valor_kz INTEGER NOT NULL CHECK (valor_kz > 0), descricao TEXT, comprovativo_url TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (estado IN ('PENDENTE','CONFIRMADO')),
  saldo_depois_kz INTEGER, dia TEXT, chave_unica TEXT, confirmado_por TEXT, confirmado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_transacoes_carteira_chave ON transacoes_carteira (chave_unica) WHERE chave_unica IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_transacoes_carteira ON transacoes_carteira (carteira_id, criado_em);
