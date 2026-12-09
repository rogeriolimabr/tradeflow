-- Módulo CAMPO · Razão de cupões (T43b): MovimentoCupao de cupoesCampo do Base44 (app Campo). Imutável: só se acrescenta.
CREATE TABLE IF NOT EXISTS movimentos_cupao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  numero_registro TEXT NOT NULL, sequencia INTEGER NOT NULL DEFAULT 0,
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, loja_nome TEXT,
  promotora_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('ENTREGA_PROMOTORA','ENTREGA_CONSUMIDOR','DEVOLUCAO','TRANSFERENCIA','ANULACAO','PERDA','AJUSTE_CONTAGEM')),
  saldo_delta REAL NOT NULL DEFAULT 0, quantidade REAL NOT NULL DEFAULT 0, saldo_apos REAL NOT NULL DEFAULT 0,
  serie_inicial TEXT, serie_final TEXT, cupao_numero TEXT, venda_id TEXT,
  autor_id TEXT, autor_nome TEXT, entregue_por_id TEXT, entregue_por_nome TEXT, motivo TEXT,
  transferencia_id TEXT, transferencia_par_id TEXT, autorizado_por_id TEXT, autorizado_por_nome TEXT,
  anula_registro TEXT, anula_movimento_id TEXT, prova_entrega_uri TEXT,
  talao_ultimo_usado REAL NOT NULL DEFAULT 0, talao_ajustado_por_id TEXT, talao_ajustado_por_nome TEXT, talao_ajustado_em TEXT, talao_nota TEXT,
  data TEXT, hora TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_movimentos_cupao_registo ON movimentos_cupao (empresa_id, numero_registro);
CREATE INDEX IF NOT EXISTS ix_movimentos_cupao ON movimentos_cupao (empresa_id, acao_id, promotora_id, tipo);
