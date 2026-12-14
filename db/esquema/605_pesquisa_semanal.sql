-- Módulo CAMPO · T46: pesquisa semanal por função (PesquisaSemanalCampo, PerguntaPesquisaSemanal, RespostaPesquisaSemanal) do Base44, app Campo.
CREATE TABLE IF NOT EXISTS pesquisas_semanais_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  semana TEXT NOT NULL, titulo TEXT NOT NULL, subtitulo TEXT, data_inicio TEXT, data_fim TEXT,
  pontos_por_acerto REAL NOT NULL DEFAULT 2 CHECK (pontos_por_acerto >= 0), ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, semana)
);
CREATE TABLE IF NOT EXISTS perguntas_pesquisa_semanal (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  pesquisa_id TEXT NOT NULL REFERENCES pesquisas_semanais_campo (id), semana TEXT, ordem INTEGER NOT NULL DEFAULT 0,
  tipo TEXT NOT NULL DEFAULT 'DIA' CHECK (tipo IN ('DIA','CONQUISTA','IA','LIVRE')), tema TEXT, enunciado TEXT NOT NULL,
  funcao_alvo TEXT NOT NULL CHECK (funcao_alvo IN ('ESCRITORIO_GESTAO','SUPERVISOR','CAMPO')),
  bloco INTEGER NOT NULL DEFAULT 1 CHECK (bloco BETWEEN 1 AND 6), versao_pergunta TEXT NOT NULL DEFAULT 'atual',
  tipo_resposta TEXT NOT NULL DEFAULT 'TEXTO' CHECK (tipo_resposta IN ('TEXTO','LOJA','OPCAO')), opcoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_perguntas_pesquisa ON perguntas_pesquisa_semanal (empresa_id, pesquisa_id);
CREATE TABLE IF NOT EXISTS respostas_pesquisa_semanal (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  pesquisa_id TEXT NOT NULL REFERENCES pesquisas_semanais_campo (id), semana TEXT,
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT, funcao TEXT, funcao_alvo TEXT,
  respostas_json TEXT, acertos INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, aproveitamento INTEGER NOT NULL DEFAULT 0,
  pontos_ganhos REAL NOT NULL DEFAULT 0, data TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, pesquisa_id, colaborador_id)
);
