-- Módulo CAMPO · T48b: quiz de produtos Cowbell (PerguntaQuizCowbell e TentativaQuizCowbell do Base44, app Campo).
CREATE TABLE IF NOT EXISTS perguntas_quiz_cowbell (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  lote_id TEXT NOT NULL, acao_id TEXT REFERENCES acoes_campo (id), ordem INTEGER NOT NULL DEFAULT 1, produto TEXT,
  enunciado TEXT NOT NULL, opcoes_json TEXT NOT NULL, resposta_correta INTEGER NOT NULL, explicacao TEXT,
  ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_perguntas_quiz_cowbell ON perguntas_quiz_cowbell (empresa_id, lote_id);
CREATE TABLE IF NOT EXISTS tentativas_quiz_cowbell (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  lote_id TEXT NOT NULL, acao_id TEXT REFERENCES acoes_campo (id),
  colaborador_id TEXT REFERENCES colaboradores (id), pessoa_nome TEXT, respostas_json TEXT NOT NULL,
  acertos INTEGER NOT NULL, total INTEGER NOT NULL, score INTEGER NOT NULL, aprovado TEXT NOT NULL CHECK (aprovado IN ('SIM','NAO')),
  pontos_ganhos INTEGER NOT NULL DEFAULT 0, tentativa INTEGER NOT NULL, dia TEXT NOT NULL, data_hora TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_tentativas_quiz_cowbell ON tentativas_quiz_cowbell (empresa_id, colaborador_id);
