-- Módulo CAMPO · Alocações às ações (T41a): AlocacaoAcao e substituirEquipeCampo do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS alocacoes_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id),
  pessoa_tipo TEXT NOT NULL CHECK (pessoa_tipo IN ('PROMOTORA','SUPERVISOR','COORDENADOR','GESTOR','RESPONSAVEL_AGENCIA')),
  pessoa_id TEXT NOT NULL REFERENCES colaboradores (id), pessoa_nome TEXT,
  data_inicio TEXT, data_fim TEXT,
  status TEXT NOT NULL DEFAULT 'ATIVA' CHECK (status IN ('ATIVA','RESERVA','ENCERRADA')),
  principal INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0, 1)),
  ponto_principal TEXT, turno TEXT, horario_inicio TEXT, horario_fim TEXT,
  deslocamento_autorizado INTEGER NOT NULL DEFAULT 0 CHECK (deslocamento_autorizado IN (0, 1)),
  ponto_deslocamento TEXT, data_deslocamento TEXT, observacoes TEXT,
  substitui_alocacao_id TEXT REFERENCES alocacoes_acao (id), motivo_substituicao TEXT,
  substituido_por_alocacao_id TEXT, substituido_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_alocacoes_acao ON alocacoes_acao (empresa_id, acao_id, status);
