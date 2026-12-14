-- Módulo CAMPO · T44f: passos do roteiro de cada ação (RoteiroItem do Base44).
CREATE TABLE IF NOT EXISTS itens_roteiro_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), ordem REAL NOT NULL DEFAULT 0, titulo TEXT NOT NULL, descricao TEXT,
  tipo TEXT NOT NULL DEFAULT 'tarefa' CHECK (tipo IN ('pergunta','tarefa','checklist')),
  campo_tipo TEXT NOT NULL DEFAULT 'CONCLUSAO' CHECK (campo_tipo IN ('CONCLUSAO','TEXTO','TEXTO_LONGO','NUMERO','MOEDA','OPCAO','MULTIPLA','SIM_NAO','DATA')),
  fase TEXT NOT NULL DEFAULT 'durante' CHECK (fase IN ('antes','durante','depois')),
  obrigatorio INTEGER NOT NULL DEFAULT 0 CHECK (obrigatorio IN (0, 1)), opcoes TEXT NOT NULL DEFAULT '[]', pontos REAL NOT NULL DEFAULT 0,
  publico TEXT NOT NULL DEFAULT '[]', depende_de_id TEXT REFERENCES itens_roteiro_acao (id),
  evidencia_obrigatoria INTEGER NOT NULL DEFAULT 0 CHECK (evidencia_obrigatoria IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_itens_roteiro_acao ON itens_roteiro_acao (empresa_id, acao_id, ordem);
