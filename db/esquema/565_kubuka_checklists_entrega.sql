-- KUBUKA · checklist e fotos da entrega (T57e): réplica de ChecklistEntrega (checklistEntregaOlive).
-- Prova da receção no armazém e da entrega ao cliente; não se altera nem se arquiva. Não mexe no stock.
CREATE TABLE IF NOT EXISTS kubuka_checklists_entrega (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  entrega_id TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('RECECAO', 'ENTREGA')),
  checklist_json TEXT, fotos_uri TEXT, latitude REAL, longitude REAL,
  request_id TEXT NOT NULL, pedido_id TEXT, entrega_numero TEXT, cliente_nome TEXT, conta_contratante_id TEXT,
  registado_por TEXT, registado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_kubuka_checklists_request ON kubuka_checklists_entrega (empresa_id, request_id);
