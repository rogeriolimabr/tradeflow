-- Módulo CAMPO · Folgas coletivas da empresa (T42g): dias da semana sem trabalho (réplica de Empresa.folgas_semanais do Base44).
CREATE TABLE IF NOT EXISTS folgas_empresa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  dia TEXT NOT NULL CHECK (dia IN ('DOM','SEG','TER','QUA','QUI','SEX','SAB')),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_folgas_empresa_dia ON folgas_empresa (empresa_id, dia) WHERE arquivado = 0;
