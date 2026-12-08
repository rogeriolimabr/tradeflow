-- QUERO · ofertas (T71c): estado VISTA (o dono da demanda abriu a oferta), como STATUS_OFERTA do app Demanda do Base44.
-- Um CHECK não se altera em SQLite: a tabela é recriada com os mesmos campos + VISTA (mesmo padrão da 300; antes da primeira carga de produção).
-- Uma oferta ativa por vendedor e demanda passa a contar ENVIADA, VISTA e ACEITE.
DROP TRIGGER IF EXISTS quero_oferta_produto_do_vendedor;
DROP INDEX IF EXISTS ux_quero_oferta_ativa;
DROP INDEX IF EXISTS ux_quero_oferta_aceite;
CREATE TABLE quero_ofertas_novo (
  id                   TEXT PRIMARY KEY,
  demanda_id           TEXT NOT NULL REFERENCES quero_demandas (id),
  empresa_id           TEXT NOT NULL REFERENCES empresas (id),
  produto_id           TEXT NOT NULL REFERENCES produtos (id),
  preco_unitario_kz    REAL NOT NULL CHECK (preco_unitario_kz >= 0),
  quantidade_disponivel REAL CHECK (quantidade_disponivel IS NULL OR quantidade_disponivel > 0),
  prazo_entrega_horas  INTEGER CHECK (prazo_entrega_horas IS NULL OR prazo_entrega_horas > 0),
  observacoes          TEXT,
  status               TEXT NOT NULL DEFAULT 'ENVIADA' CHECK (status IN ('ENVIADA', 'VISTA', 'ACEITE', 'RECUSADA', 'RETIRADA', 'EXPIRADA')),
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1))
);
INSERT INTO quero_ofertas_novo (id, demanda_id, empresa_id, produto_id, preco_unitario_kz, quantidade_disponivel, prazo_entrega_horas, observacoes, status, versao, criado_em, criado_por, atualizado_em, atualizado_por, arquivado)
SELECT id, demanda_id, empresa_id, produto_id, preco_unitario_kz, quantidade_disponivel, prazo_entrega_horas, observacoes, status, versao, criado_em, criado_por, atualizado_em, atualizado_por, arquivado
FROM quero_ofertas;
DROP TABLE quero_ofertas;
ALTER TABLE quero_ofertas_novo RENAME TO quero_ofertas;
CREATE UNIQUE INDEX ux_quero_oferta_ativa  ON quero_ofertas (demanda_id, empresa_id) WHERE status IN ('ENVIADA', 'VISTA', 'ACEITE');
CREATE UNIQUE INDEX ux_quero_oferta_aceite ON quero_ofertas (demanda_id) WHERE status = 'ACEITE';
CREATE TRIGGER quero_oferta_produto_do_vendedor BEFORE INSERT ON quero_ofertas
WHEN (SELECT empresa_id FROM produtos WHERE id = NEW.produto_id) IS NOT NEW.empresa_id
BEGIN SELECT RAISE(ABORT, 'O produto da oferta tem de ser do catálogo do vendedor.'); END;
