-- KUBUKA · T56j: reservas de stock no livro de movimentos (réplica de mapearEfeitoStock do Base44).
-- Dois tipos novos, RESERVA e RESERVA_LIBERACAO: não mexem no saldo físico, só no reservado (disponível = físico − reservado).
-- Reconstrução da tabela por causa do CHECK do tipo; a vista kubuka_saldos continua a ser só o físico.
DROP VIEW IF EXISTS kubuka_saldos;
CREATE TABLE kubuka_movimentos_stock_novo (
  id            TEXT PRIMARY KEY,
  empresa_id    TEXT NOT NULL REFERENCES empresas (id),
  produto_id    TEXT NOT NULL REFERENCES produtos (id),
  local_id      TEXT NOT NULL REFERENCES kubuka_locais_stock (id),
  tipo          TEXT NOT NULL CHECK (tipo IN (
                  'SALDO_ABERTURA', 'ENTRADA', 'SAIDA_VENDA', 'DEVOLUCAO',
                  'TRANSFERENCIA_ENTRADA', 'TRANSFERENCIA_SAIDA',
                  'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA',
                  'RESERVA', 'RESERVA_LIBERACAO')),
  quantidade    REAL NOT NULL CHECK (quantidade > 0),
  origem_modulo TEXT CHECK (origem_modulo IN ('QUERO', 'KUBUKA', 'CRM', 'TRADEFLOW', 'IMPORTACAO')),
  origem_tipo   TEXT,
  origem_id     TEXT,
  custo_unitario REAL CHECK (custo_unitario IS NULL OR custo_unitario >= 0),
  motivo        TEXT,
  em            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  usuario_id    TEXT,
  request_id    TEXT,
  versao        INTEGER NOT NULL DEFAULT 1,
  arquivado     INTEGER NOT NULL DEFAULT 0 CHECK (arquivado = 0),
  criado_em     TEXT, criado_por TEXT, atualizado_em TEXT, atualizado_por TEXT,
  CHECK (tipo NOT IN ('AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA') OR motivo IS NOT NULL)
);
DROP TRIGGER IF EXISTS kubuka_mov_imutavel_upd;
DROP TRIGGER IF EXISTS kubuka_mov_imutavel_del;
INSERT INTO kubuka_movimentos_stock_novo (id, empresa_id, produto_id, local_id, tipo, quantidade, origem_modulo, origem_tipo, origem_id, custo_unitario, motivo, em, usuario_id, request_id,
  versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por)
SELECT id, empresa_id, produto_id, local_id, tipo, quantidade, origem_modulo, origem_tipo, origem_id, custo_unitario, motivo, em, usuario_id, request_id,
  versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por
FROM kubuka_movimentos_stock;
DROP TABLE kubuka_movimentos_stock;
ALTER TABLE kubuka_movimentos_stock_novo RENAME TO kubuka_movimentos_stock;
CREATE INDEX IF NOT EXISTS ix_kubuka_mov_saldo ON kubuka_movimentos_stock (produto_id, local_id, em);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_mov_origem ON kubuka_movimentos_stock (origem_tipo, origem_id, tipo, local_id) WHERE origem_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_mov_abertura ON kubuka_movimentos_stock (produto_id, local_id) WHERE tipo = 'SALDO_ABERTURA';

-- Saldo físico por produto e local (reservas não contam). NULL = desconhecido (ainda não houve contagem de abertura).
CREATE VIEW kubuka_saldos AS
SELECT
  m.empresa_id, m.produto_id, m.local_id,
  CASE WHEN SUM(m.tipo = 'SALDO_ABERTURA') = 0 THEN NULL
       ELSE SUM(CASE WHEN m.tipo IN ('SALDO_ABERTURA', 'ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO') THEN m.quantidade
                     WHEN m.tipo IN ('SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA') THEN -m.quantidade
                     ELSE 0 END)
  END AS saldo,
  MAX(m.em) AS ultimo_movimento_em
FROM kubuka_movimentos_stock m
GROUP BY m.empresa_id, m.produto_id, m.local_id;

-- Posição: físico (saldo), reservado e disponível. Sem abertura o físico e o disponível são NULL; o reservado conta sempre.
CREATE VIEW kubuka_posicoes AS
SELECT
  m.empresa_id, m.produto_id, m.local_id,
  CASE WHEN SUM(m.tipo = 'SALDO_ABERTURA') = 0 THEN NULL
       ELSE SUM(CASE WHEN m.tipo IN ('SALDO_ABERTURA', 'ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO') THEN m.quantidade
                     WHEN m.tipo IN ('SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA') THEN -m.quantidade
                     ELSE 0 END)
  END AS fisico,
  SUM(CASE WHEN m.tipo = 'RESERVA' THEN m.quantidade WHEN m.tipo = 'RESERVA_LIBERACAO' THEN -m.quantidade ELSE 0 END) AS reservado,
  CASE WHEN SUM(m.tipo = 'SALDO_ABERTURA') = 0 THEN NULL
       ELSE SUM(CASE WHEN m.tipo IN ('SALDO_ABERTURA', 'ENTRADA', 'DEVOLUCAO', 'TRANSFERENCIA_ENTRADA', 'AJUSTE_POSITIVO') THEN m.quantidade
                     WHEN m.tipo IN ('SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA') THEN -m.quantidade
                     WHEN m.tipo = 'RESERVA' THEN -m.quantidade
                     WHEN m.tipo = 'RESERVA_LIBERACAO' THEN m.quantidade
                     ELSE 0 END)
  END AS disponivel
FROM kubuka_movimentos_stock m
GROUP BY m.empresa_id, m.produto_id, m.local_id;

CREATE TRIGGER kubuka_mov_mesma_empresa BEFORE INSERT ON kubuka_movimentos_stock
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT NEW.empresa_id
  OR (SELECT empresa_id FROM kubuka_locais_stock WHERE id = NEW.local_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'Produto ou local de stock de outra empresa.'); END;

CREATE TRIGGER kubuka_mov_sem_negativo BEFORE INSERT ON kubuka_movimentos_stock
WHEN NEW.tipo IN ('SAIDA_VENDA', 'TRANSFERENCIA_SAIDA', 'AJUSTE_NEGATIVO', 'PERDA')
 AND (SELECT saldo FROM kubuka_saldos WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) IS NOT NULL
 AND (SELECT saldo FROM kubuka_saldos WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) < NEW.quantidade
BEGIN SELECT RAISE(ABORT, 'Stock insuficiente: a saída é maior que o saldo conhecido.'); END;

-- Reservar só até ao disponível (saldo desconhecido não bloqueia, como já era na aprovação do pedido).
CREATE TRIGGER kubuka_mov_reserva_sem_disponivel BEFORE INSERT ON kubuka_movimentos_stock
WHEN NEW.tipo = 'RESERVA'
 AND (SELECT disponivel FROM kubuka_posicoes WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) IS NOT NULL
 AND (SELECT disponivel FROM kubuka_posicoes WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id) < NEW.quantidade
BEGIN SELECT RAISE(ABORT, 'Stock disponível insuficiente para reservar.'); END;

-- Libertar nunca mais do que está reservado.
CREATE TRIGGER kubuka_mov_liberacao_excede BEFORE INSERT ON kubuka_movimentos_stock
WHEN NEW.tipo = 'RESERVA_LIBERACAO'
 AND COALESCE((SELECT reservado FROM kubuka_posicoes WHERE produto_id = NEW.produto_id AND local_id = NEW.local_id), 0) < NEW.quantidade
BEGIN SELECT RAISE(ABORT, 'Não há tanto stock reservado para libertar.'); END;

CREATE TRIGGER kubuka_mov_imutavel_upd BEFORE UPDATE ON kubuka_movimentos_stock
BEGIN SELECT RAISE(ABORT, 'Movimentos de stock são imutáveis: corrija com um movimento de ajuste.'); END;
CREATE TRIGGER kubuka_mov_imutavel_del BEFORE DELETE ON kubuka_movimentos_stock
BEGIN SELECT RAISE(ABORT, 'Movimentos de stock são imutáveis: corrija com um movimento de ajuste.'); END;
