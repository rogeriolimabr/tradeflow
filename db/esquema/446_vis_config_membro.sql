-- Módulo CAMPO · Visibilidade PDV (T38b): Vis_ConfigEmpresa (módulo ativo por empresa) e Vis_Membro (papéis) do Base44.
CREATE TABLE IF NOT EXISTS vis_config_empresa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  ativo INTEGER NOT NULL DEFAULT 0 CHECK (ativo IN (0, 1)), produtos_stock_ativo INTEGER NOT NULL DEFAULT 0 CHECK (produtos_stock_ativo IN (0, 1)),
  ativado_por TEXT, ativado_em TEXT, desativado_por TEXT, desativado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_vis_config_empresa ON vis_config_empresa (empresa_id);
CREATE TABLE IF NOT EXISTS vis_membros (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  usuario_id TEXT NOT NULL REFERENCES usuarios (id),
  papel TEXT NOT NULL CHECK (papel IN ('GESTOR','SUPERVISOR','EXECUTOR','MERCHANDISER','VISUALIZADOR')),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  concedido_por TEXT, concedido_em TEXT, revogado_por TEXT, revogado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_vis_membros ON vis_membros (empresa_id, usuario_id);
