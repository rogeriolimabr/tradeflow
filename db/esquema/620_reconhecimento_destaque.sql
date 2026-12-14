-- Módulo CAMPO · T47c/T47d: reconhecimento entre colegas (ReconhecimentoPeer) e destaque diário (DestaqueDiarioCampo) do Base44, app Campo.
CREATE TABLE IF NOT EXISTS reconhecimentos_peer (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  de_colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), de_nome TEXT,
  para_colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), para_nome TEXT,
  selo_codigo TEXT NOT NULL, selo_nome TEXT, motivo TEXT NOT NULL, acao_id TEXT REFERENCES acoes_campo (id),
  dia TEXT NOT NULL, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_reconhecimentos_peer ON reconhecimentos_peer (empresa_id, de_colaborador_id, dia);
CREATE TABLE IF NOT EXISTS destaques_diarios_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  dia TEXT NOT NULL, tipo TEXT NOT NULL DEFAULT 'PROMOTORA' CHECK (tipo IN ('PROMOTORA','LOJA')),
  colaborador_id TEXT REFERENCES colaboradores (id), pessoa_nome TEXT, loja_nome TEXT,
  acao_id TEXT REFERENCES acoes_campo (id), acao_nome TEXT, motivo TEXT NOT NULL,
  pontos INTEGER NOT NULL DEFAULT 10, foto_uri TEXT,
  origem TEXT NOT NULL DEFAULT 'MANUAL' CHECK (origem IN ('MANUAL','AUTO')), criado_por_nome TEXT, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, dia, tipo)
);
