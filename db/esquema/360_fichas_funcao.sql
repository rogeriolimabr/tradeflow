-- Módulo ORGANIZAÇÃO · fichas de função (T53f): réplica de FichaFuncao do Base44 (obrigações e limites por cargo).
-- Cada lista é texto com uma linha por item («tarefa | prova | prazo» nas obrigações). `versao_ficha` é a versão do documento; `versao` é a do registo.
CREATE TABLE IF NOT EXISTS fichas_funcao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  codigo TEXT NOT NULL DEFAULT 'COORD' CHECK (codigo IN ('COORD','SUP','REP','ADM')),
  nome_funcao TEXT NOT NULL, area TEXT, missao TEXT,
  obrigacoes_diarias TEXT, obrigacoes_semanais TEXT, obrigacoes_mensais TEXT,
  decide_sozinho TEXT, decide_com_coordenador TEXT, nao_faz TEXT, entregaveis TEXT,
  substituto_funcao TEXT, versao_ficha INTEGER NOT NULL DEFAULT 1 CHECK (versao_ficha >= 1),
  vigente_desde TEXT, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_fichas_funcao_codigo ON fichas_funcao (empresa_id, codigo);
