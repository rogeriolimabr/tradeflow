-- =====================================================================================
-- Módulo KUBUKA · distribuição: viaturas, motoristas, locais de stock, movimentos de stock, entregas
--
-- Stock = LIVRO DE MOVIMENTOS (só se acrescenta). O saldo é CALCULADO, nunca escrito à mão.
--   * Saldo desconhecido (sem SALDO_ABERTURA) = NULL. Nunca se assume zero.
--   * Saída maior que o saldo conhecido é recusada (nada de stock negativo inventado).
--   * A mesma linha de pedido nunca baixa stock duas vezes.
-- =====================================================================================

CREATE TABLE IF NOT EXISTS kubuka_viaturas (
  id                 TEXT PRIMARY KEY,
  empresa_id         TEXT NOT NULL REFERENCES empresas (id),
  matricula          TEXT NOT NULL,
  marca              TEXT, modelo TEXT, ano INTEGER,
  tipo               TEXT CHECK (tipo IN ('LIGEIRO', 'PESADO', 'MOTO', 'PICK_UP', 'CAMIAO')),
  capacidade_kg      REAL CHECK (capacidade_kg IS NULL OR capacidade_kg > 0),
  estado             TEXT NOT NULL DEFAULT 'OPERACIONAL' CHECK (estado IN ('OPERACIONAL', 'EM_MANUTENCAO', 'PARADO', 'EM_ROTA', 'OFFLINE')),
  imei_rastreador    TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_viaturas_matricula ON kubuka_viaturas (upper(replace(replace(matricula, ' ', ''), '-', '')));
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_viaturas_imei      ON kubuka_viaturas (imei_rastreador) WHERE imei_rastreador IS NOT NULL;

-- O motorista É um colaborador (Organização). Aqui só ficam os dados de condução.
CREATE TABLE IF NOT EXISTS kubuka_motoristas (
  id                 TEXT PRIMARY KEY,
  empresa_id         TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id     TEXT NOT NULL UNIQUE REFERENCES colaboradores (id),
  carteira_categoria TEXT,
  carteira_validade  TEXT,
  disponibilidade    TEXT NOT NULL DEFAULT 'DISPONIVEL' CHECK (disponibilidade IN ('DISPONIVEL', 'EM_ROTA', 'EM_DESCANSO', 'FERIAS', 'AFASTADO', 'SUSPENSO')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);

-- Onde o stock está: armazém ou viatura.
CREATE TABLE IF NOT EXISTS kubuka_locais_stock (
  id          TEXT PRIMARY KEY,
  empresa_id  TEXT NOT NULL REFERENCES empresas (id),
  tipo        TEXT NOT NULL CHECK (tipo IN ('ARMAZEM', 'VIATURA')),
  nome        TEXT NOT NULL,
  viatura_id  TEXT REFERENCES kubuka_viaturas (id),
  principal   INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0, 1)),   -- armazém de onde saem os pedidos por defeito
  arquivado   INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT,
  CHECK ((tipo = 'VIATURA') = (viatura_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_locais_nome      ON kubuka_locais_stock (empresa_id, lower(nome));
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_locais_viatura   ON kubuka_locais_stock (viatura_id) WHERE viatura_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_locais_principal ON kubuka_locais_stock (empresa_id) WHERE principal = 1;

CREATE TABLE IF NOT EXISTS kubuka_movimentos_stock (
  id            TEXT PRIMARY KEY,
  empresa_id    TEXT NOT NULL REFERENCES empresas (id),
  produto_id    TEXT NOT NULL REFERENCES produtos (id),
  local_id      TEXT NOT NULL REFERENCES kubuka_locais_stock (id),
  tipo          TEXT NOT NULL CHECK (tipo IN (
                  'SALDO_ABERTURA',     -- contagem física inicial: a partir daqui o saldo é conhecido
                  'ENTRADA', 'SAIDA_VENDA', 'DEVOLUCAO',
                  'TRANSFERENCIA_ENTRADA', 'TRANSFERENCIA_SAIDA',
                  'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA')),
  quantidade    REAL NOT NULL CHECK (quantidade > 0),       -- um movimento sem quantidade não existe
  origem_modulo TEXT CHECK (origem_modulo IN ('QUERO', 'KUBUKA', 'CRM', 'TRADEFLOW', 'IMPORTACAO')),
  origem_tipo   TEXT,                                       -- ex.: 'quero_pedido_itens'
  origem_id     TEXT,
  custo_unitario REAL CHECK (custo_unitario IS NULL OR custo_unitario >= 0),
  motivo        TEXT,
  em            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  usuario_id    TEXT,
  request_id    TEXT,
  CHECK (tipo NOT IN ('AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA') OR motivo IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_kubuka_mov_saldo ON kubuka_movimentos_stock (produto_id, local_id, em);
-- Nunca duas baixas (ou duas devoluções) para a mesma linha de origem.
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_mov_origem ON kubuka_movimentos_stock (origem_tipo, origem_id, tipo, local_id) WHERE origem_id IS NOT NULL;
-- Uma única abertura de saldo por produto e local.
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_mov_abertura ON kubuka_movimentos_stock (produto_id, local_id) WHERE tipo = 'SALDO_ABERTURA';

-- Saldo por produto e local. NULL = desconhecido (ainda não houve contagem de abertura).
CREATE VIEW IF NOT EXISTS kubuka_saldos AS
SELECT
  m.empresa_id, m.produto_id, m.local_id,
  CASE WHEN SUM(m.tipo = 'SALDO_ABERTURA') = 0 THEN NULL
       ELSE SUM(CASE WHEN m.tipo IN ('SALDO_ABERTURA', 'ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO') THEN m.quantidade
                     ELSE -m.quantidade END)
  END AS saldo,
  MAX(m.em) AS ultimo_movimento_em
FROM kubuka_movimentos_stock m
GROUP BY m.empresa_id, m.produto_id, m.local_id;

CREATE TRIGGER IF NOT EXISTS kubuka_mov_mesma_empresa BEFORE INSERT ON kubuka_movimentos_stock
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT NEW.empresa_id
  OR (SELECT empresa_id FROM kubuka_locais_stock WHERE id = NEW.local_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'Produto ou local de stock de outra empresa.'); END;

CREATE TRIGGER IF NOT EXISTS kubuka_mov_sem_negativo BEFORE INSERT ON kubuka_movimentos_stock
WHEN NEW.tipo IN ('SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA')
 AND (SELECT saldo FROM kubuka_saldos WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) IS NOT NULL
 AND (SELECT saldo FROM kubuka_saldos WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) < NEW.quantidade
BEGIN SELECT RAISE(ABORT, 'Stock insuficiente: a saída é maior que o saldo conhecido.'); END;

CREATE TRIGGER IF NOT EXISTS kubuka_mov_imutavel_upd BEFORE UPDATE ON kubuka_movimentos_stock
BEGIN SELECT RAISE(ABORT, 'Movimentos de stock são imutáveis: corrija com um movimento de ajuste.'); END;
CREATE TRIGGER IF NOT EXISTS kubuka_mov_imutavel_del BEFORE DELETE ON kubuka_movimentos_stock
BEGIN SELECT RAISE(ABORT, 'Movimentos de stock são imutáveis: corrija com um movimento de ajuste.'); END;

-- Entregas (uma ativa por pedido; parciais geram nova entrega só depois de encerrar a anterior).
CREATE TABLE IF NOT EXISTS kubuka_entregas (
  id               TEXT PRIMARY KEY,
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),
  numero           TEXT NOT NULL,
  pedido_id        TEXT NOT NULL REFERENCES quero_pedidos (id),
  cliente_id       TEXT NOT NULL REFERENCES crm_clientes (id),
  motorista_id     TEXT REFERENCES kubuka_motoristas (id),
  viatura_id       TEXT REFERENCES kubuka_viaturas (id),
  local_saida_id   TEXT NOT NULL REFERENCES kubuka_locais_stock (id),
  status           TEXT NOT NULL DEFAULT 'PLANEADA' CHECK (status IN ('PLANEADA', 'EM_ROTA', 'ENTREGUE', 'PARCIAL', 'RECUSADA', 'CANCELADA')),
  endereco_entrega TEXT,                -- morada combinada para ESTA entrega (fotografia do momento)
  latitude         REAL, longitude REAL,
  data_prevista    TEXT, saida_em TEXT, entregue_em TEXT,
  recebedor        TEXT, evidencia_uri TEXT, motivo TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (status NOT IN ('PARCIAL', 'RECUSADA', 'CANCELADA') OR motivo IS NOT NULL),
  CHECK (status <> 'ENTREGUE' OR entregue_em IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_entregas_numero ON kubuka_entregas (empresa_id, numero);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_entregas_ativa  ON kubuka_entregas (pedido_id) WHERE status IN ('PLANEADA', 'EM_ROTA');

CREATE TABLE IF NOT EXISTS kubuka_entrega_itens (
  id                  TEXT PRIMARY KEY,
  entrega_id          TEXT NOT NULL REFERENCES kubuka_entregas (id),
  pedido_item_id      TEXT NOT NULL REFERENCES quero_pedido_itens (id),
  quantidade_prevista REAL NOT NULL CHECK (quantidade_prevista > 0),
  quantidade_entregue REAL CHECK (quantidade_entregue IS NULL OR quantidade_entregue >= 0),  -- NULL até o motorista confirmar
  quantidade_recusada REAL CHECK (quantidade_recusada IS NULL OR quantidade_recusada >= 0),
  UNIQUE (entrega_id, pedido_item_id),
  CHECK (coalesce(quantidade_entregue, 0) + coalesce(quantidade_recusada, 0) <= quantidade_prevista)
);
