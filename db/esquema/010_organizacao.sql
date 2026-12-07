-- =====================================================================================
-- Módulo ORGANIZAÇÃO · empresas (inquilino), equipes, colaboradores
-- Espelha src/modulos/organizacao (mesmos nomes de campo do sistema atual).
-- =====================================================================================

CREATE TABLE IF NOT EXISTS empresas (
  id                     TEXT PRIMARY KEY,
  nome                   TEXT NOT NULL,
  nome_curto             TEXT,
  nif                    TEXT,
  categoria              TEXT,
  estado                 TEXT NOT NULL DEFAULT 'ATIVA' CHECK (estado IN ('ATIVA', 'PROSPECTO', 'SUSPENSA')),
  plano                  TEXT CHECK (plano IN ('STARTER', 'PRO', 'ENTERPRISE', 'INTERNO')),
  modo_gestao            TEXT CHECK (modo_gestao IN ('GESTAO_WFCR', 'GESTAO_CLIENTE')),
  responsavel            TEXT, telefone TEXT, email TEXT,
  provincia              TEXT, municipio TEXT, endereco TEXT,
  cor_primaria           TEXT,
  horas_esperadas_dia    REAL CHECK (horas_esperadas_dia BETWEEN 1 AND 24),
  tolerancia_checkin_min INTEGER CHECK (tolerancia_checkin_min BETWEEN 0 AND 240),
  observacoes            TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_empresas_nome ON empresas (lower(nome));
CREATE UNIQUE INDEX IF NOT EXISTS ux_empresas_nif  ON empresas (upper(replace(replace(nif, ' ', ''), '-', ''))) WHERE nif IS NOT NULL;

CREATE TABLE IF NOT EXISTS colaboradores (
  id                   TEXT PRIMARY KEY,
  empresa_id           TEXT NOT NULL REFERENCES empresas (id),
  nome                 TEXT NOT NULL,
  -- MOTORISTA acrescentado para o KubuKa (o motorista é um colaborador, não uma pessoa duplicada).
  funcao               TEXT NOT NULL CHECK (funcao IN ('PROMOTOR', 'REPOSITOR', 'SUPERVISOR', 'COORDENADOR', 'GERENTE', 'MOTORISTA', 'VENDEDOR', 'OUTRO')),
  status               TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'INATIVO')),
  telefone             TEXT,
  email                TEXT,
  equipe_id            TEXT REFERENCES equipes (id),  -- (o SQLite aceita a referência antes de a tabela existir)
  supervisor_id        TEXT REFERENCES colaboradores (id),
  origem               TEXT CHECK (origem IN ('CLIENTE', 'WFCR')),
  data_inicio          TEXT,
  dias_trabalho_semana INTEGER CHECK (dias_trabalho_semana BETWEEN 1 AND 7),
  sem_smartphone       INTEGER NOT NULL DEFAULT 0 CHECK (sem_smartphone IN (0, 1)),
  observacoes          TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (supervisor_id IS NULL OR supervisor_id <> id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_colaboradores_email    ON colaboradores (empresa_id, lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_colaboradores_telefone ON colaboradores (empresa_id, telefone) WHERE telefone IS NOT NULL;

CREATE TABLE IF NOT EXISTS equipes (
  id               TEXT PRIMARY KEY,
  empresa_id       TEXT NOT NULL REFERENCES empresas (id),
  nome             TEXT NOT NULL,
  supervisor_id    TEXT REFERENCES colaboradores (id),
  provincia        TEXT,
  meta_visitas_mes INTEGER CHECK (meta_visitas_mes >= 0),
  cor              TEXT,
  ativo            INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_equipes_nome ON equipes (empresa_id, lower(nome));
CREATE INDEX IF NOT EXISTS ix_colaboradores_equipe ON colaboradores (equipe_id);
