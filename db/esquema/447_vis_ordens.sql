-- Módulo CAMPO · Visibilidade PDV (T38c): Vis_Ordem do Base44 (ordens de trabalho de merchandising e a sua conclusão).
CREATE TABLE IF NOT EXISTS vis_ordens (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  loja_id TEXT NOT NULL REFERENCES lojas (id),
  tipo_trabalho TEXT NOT NULL CHECK (tipo_trabalho IN ('APLICAR','SUBSTITUIR','REPARAR','REMOVER','MEDIR')),
  material TEXT, quantidade REAL CHECK (quantidade IS NULL OR quantidade >= 0), foto_referencia TEXT,
  responsavel_id TEXT REFERENCES usuarios (id), prazo TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (estado IN ('PENDENTE','FEITA','NAO_FEITA')),
  motivo TEXT, observacao_conclusao TEXT, foto_evidencia TEXT, visita_id TEXT REFERENCES vis_visitas (id),
  confirmado_conclusao INTEGER NOT NULL DEFAULT 0 CHECK (confirmado_conclusao IN (0, 1)),
  concluido_em TEXT, confirmado_por_id TEXT, confirmado_em TEXT, confirmacao_declaracao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_vis_ordens ON vis_ordens (empresa_id, estado, responsavel_id);
