-- KUBUKA · lote de abertura de stock (T56f): réplica do registo da operação de oliveAbertura.ts do Base44.
-- O estado e as contagens só avançam pela ação `aplicar` do servidor; o lote aplicado nunca se altera nem se apaga.
CREATE TABLE IF NOT EXISTS kubuka_aberturas_stock (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  lote_id TEXT NOT NULL, conta_contratante_id TEXT NOT NULL,
  data_referencia TEXT NOT NULL, armazem_ref TEXT NOT NULL,
  linhas TEXT NOT NULL, total_un INTEGER NOT NULL CHECK (total_un >= 0),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'NAO_APLICADO' CHECK (status IN ('NAO_APLICADO','CONCLUIDA','FALHADA')),
  linhas_total INTEGER NOT NULL DEFAULT 0, linhas_aplicadas INTEGER NOT NULL DEFAULT 0,
  aplicado_por TEXT, aplicado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_aberturas_lote ON kubuka_aberturas_stock (empresa_id, lote_id);
