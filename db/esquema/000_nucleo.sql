-- =====================================================================================
-- TradeFlow · NÚCLEO · auditoria, histórico de versões e idempotência
-- Motor: SQLite 3.38+ (node:sqlite, sem dependências nativas — corre no Termux).
-- Regras transversais deste esquema:
--   * NUNCA "DEFAULT 0" em quantidade, preço ou stock: desconhecido = NULL.
--   * Nada é apagado de auditoria, histórico, movimentos de stock nem interações (triggers).
--   * Duplicados são impedidos pela base de dados (índices UNIQUE), não só pela aplicação.
-- =====================================================================================
-- (PRAGMAs — foreign_keys, WAL, busy_timeout — são definidos pela aplicação ao abrir a base.)

-- Quem fez o quê, em que módulo. Só se acrescenta.
CREATE TABLE IF NOT EXISTS auditoria (
  id              TEXT PRIMARY KEY,
  em              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  usuario_id      TEXT,
  usuario_nome    TEXT NOT NULL DEFAULT 'sistema',
  empresa_id      TEXT,                       -- sem FK: a auditoria sobrevive ao registro
  modulo          TEXT NOT NULL,              -- organizacao | pdv | catalogo | acesso | crm | kubuka | quero
  recurso         TEXT NOT NULL,              -- tabela/recurso afetado
  registro_id     TEXT,
  registro_titulo TEXT,
  acao            TEXT NOT NULL,              -- criar | editar | arquivar | restaurar | excluir | confirmar | baixa_stock | ...
  alteracoes      TEXT CHECK (alteracoes IS NULL OR json_valid(alteracoes)),  -- {campo: [antes, depois]}
  request_id      TEXT                        -- liga todos os passos da mesma operação (ex.: um pedido QUERO)
);
CREATE INDEX IF NOT EXISTS ix_auditoria_registro ON auditoria (recurso, registro_id, em);
CREATE INDEX IF NOT EXISTS ix_auditoria_empresa  ON auditoria (empresa_id, em);
CREATE INDEX IF NOT EXISTS ix_auditoria_request  ON auditoria (request_id);
CREATE TRIGGER IF NOT EXISTS auditoria_imutavel_upd BEFORE UPDATE ON auditoria
BEGIN SELECT RAISE(ABORT, 'A auditoria é imutável.'); END;
CREATE TRIGGER IF NOT EXISTS auditoria_imutavel_del BEFORE DELETE ON auditoria
BEGIN SELECT RAISE(ABORT, 'A auditoria é imutável.'); END;

-- Fotografia completa de cada versão de cada registro (para ver/recuperar qualquer estado passado).
CREATE TABLE IF NOT EXISTS historico_registros (
  id          TEXT PRIMARY KEY,
  recurso     TEXT NOT NULL,
  registro_id TEXT NOT NULL,
  versao      INTEGER NOT NULL CHECK (versao >= 1),
  dados       TEXT NOT NULL CHECK (json_valid(dados)),
  em          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  usuario_id  TEXT,
  request_id  TEXT,
  UNIQUE (recurso, registro_id, versao)
);
CREATE TRIGGER IF NOT EXISTS historico_imutavel_upd BEFORE UPDATE ON historico_registros
BEGIN SELECT RAISE(ABORT, 'O histórico é imutável.'); END;
CREATE TRIGGER IF NOT EXISTS historico_imutavel_del BEFORE DELETE ON historico_registros
BEGIN SELECT RAISE(ABORT, 'O histórico é imutável.'); END;

-- Idempotência: o mesmo pedido enviado duas vezes (rede fraca, botão duplo, offline)
-- devolve o resultado da primeira vez em vez de criar outro.
CREATE TABLE IF NOT EXISTS idempotencia (
  empresa_id     TEXT NOT NULL,
  operacao       TEXT NOT NULL,               -- ex.: 'quero.pedido.criar'
  request_id     TEXT NOT NULL,
  resultado_tipo TEXT,
  resultado_id   TEXT,
  em             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (empresa_id, operacao, request_id)
);
