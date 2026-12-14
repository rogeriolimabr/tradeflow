-- Módulo CAMPO · T50d: semanas e slides do guia de formação (GuiaSemanaCampo e GuiaSlideCampo do Base44).
CREATE TABLE IF NOT EXISTS guias_semana_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  semana INTEGER NOT NULL CHECK (semana BETWEEN 1 AND 4), tema TEXT NOT NULL,
  funcao_foco TEXT CHECK (funcao_foco IS NULL OR funcao_foco IN ('PROMOTORA','REPOSITOR','SUPERVISOR','COORDENADOR','GESTOR_CLIENTE')),
  descricao TEXT, ordem INTEGER NOT NULL DEFAULT 0, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_guias_semana_campo ON guias_semana_campo (empresa_id, semana);
CREATE TABLE IF NOT EXISTS guias_slide_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  semana INTEGER NOT NULL CHECK (semana BETWEEN 1 AND 4), ordem INTEGER NOT NULL DEFAULT 0, funcoes TEXT NOT NULL DEFAULT '[]',
  titulo TEXT NOT NULL, icone TEXT, cor TEXT, passos TEXT NOT NULL DEFAULT '[]', bloqueios TEXT NOT NULL DEFAULT '[]', exemplo TEXT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_guias_slide_campo ON guias_slide_campo (empresa_id, semana, ordem);
