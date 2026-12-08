-- Módulo CAMPO · Escala das ações (T41b): EscalaAcao e gerarEscalaAcao do Base44 (app Campo).
CREATE TABLE IF NOT EXISTS escalas_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id),
  pessoa_id TEXT NOT NULL REFERENCES colaboradores (id), pessoa_nome TEXT, pessoa_tipo TEXT,
  data TEXT NOT NULL, ponto TEXT, turno TEXT, horario_inicio TEXT, horario_fim TEXT,
  status TEXT NOT NULL DEFAULT 'PLANEADA' CHECK (status IN ('PLANEADA','CONFIRMADA','SUBSTITUIDA','CANCELADA')),
  substituto_id TEXT REFERENCES colaboradores (id), substituto_nome TEXT, motivo_substituicao TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_escalas_acao ON escalas_acao (empresa_id, acao_id, data);
