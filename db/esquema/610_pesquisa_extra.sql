-- Módulo CAMPO · T46: plano de ação da pesquisa, banco de perguntas e pesquisa do consumidor (Base44, app Campo).
CREATE TABLE IF NOT EXISTS planos_acao_pesquisa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  semana TEXT, tema TEXT, titulo TEXT NOT NULL, descricao TEXT, responsavel_nome TEXT, responsavel_email TEXT, prazo TEXT,
  prioridade TEXT NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('ALTA','MEDIA','BAIXA')),
  status TEXT NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO','EM_CURSO','CONCLUIDO')),
  origem_resposta_id TEXT REFERENCES respostas_pesquisa_semanal (id), origem_nome TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS banco_perguntas_pesquisa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  tipo TEXT NOT NULL DEFAULT 'DIA' CHECK (tipo IN ('DIA','CONQUISTA','IA','LIVRE')), tema TEXT, enunciado TEXT NOT NULL,
  funcao_alvo TEXT NOT NULL CHECK (funcao_alvo IN ('ESCRITORIO_GESTAO','SUPERVISOR','CAMPO','CONSUMIDOR','COORDENADOR')),
  acao_id TEXT REFERENCES acoes_campo (id), tipo_resposta TEXT NOT NULL DEFAULT 'TEXTO' CHECK (tipo_resposta IN ('TEXTO','LOJA','OPCAO')), opcoes TEXT,
  dia_semana INTEGER NOT NULL DEFAULT 0 CHECK (dia_semana BETWEEN 0 AND 7), bloco INTEGER NOT NULL DEFAULT 1 CHECK (bloco BETWEEN 1 AND 6),
  versao_pergunta TEXT NOT NULL DEFAULT 'atual', ordem INTEGER NOT NULL DEFAULT 0, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)), observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS pesquisas_consumidor (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT,
  loja TEXT, produto_nome TEXT, data TEXT NOT NULL, perguntas_json TEXT, respostas_json TEXT,
  consumidor_nome TEXT, consumidor_idade INTEGER CHECK (consumidor_idade IS NULL OR consumidor_idade BETWEEN 1 AND 120), genero TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pesquisas_consumidor ON pesquisas_consumidor (empresa_id, acao_id, data);
