-- =====================================================================================
-- Módulo ORGANIZAÇÃO · recrutamento (T34): réplica de ProcessoRecrutamento e CandidatoWFCR do Base44.
-- Código do link, protocolo, vagas preenchidas e carimbos de decisão vêm do servidor.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS processos_recrutamento (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, descricao TEXT, tema_apresentacao TEXT, perguntas_ia TEXT,
  data_inicio TEXT, data_fim TEXT,
  vagas_disponiveis INTEGER NOT NULL DEFAULT 1 CHECK (vagas_disponiveis >= 0),
  vagas_preenchidas INTEGER NOT NULL DEFAULT 0 CHECK (vagas_preenchidas >= 0),
  link_externo_codigo TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_processos_recrutamento_codigo ON processos_recrutamento (link_externo_codigo);
CREATE TABLE IF NOT EXISTS candidatos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  processo_id TEXT REFERENCES processos_recrutamento (id),
  protocolo TEXT NOT NULL, email TEXT NOT NULL, nome_completo TEXT, telefone TEXT, data_nascimento TEXT,
  provincia_morada TEXT, municipio TEXT, bairro TEXT, escolaridade TEXT, funcoes_interesse TEXT,
  cadastro_concluido INTEGER NOT NULL DEFAULT 0 CHECK (cadastro_concluido IN (0, 1)),
  pontuacao_total INTEGER CHECK (pontuacao_total IS NULL OR (pontuacao_total BETWEEN 0 AND 100)),
  status TEXT NOT NULL DEFAULT 'NOVO' CHECK (status IN ('NOVO','EM_ANALISE','APROVADO','BANCO_RESERVA','CONTRATADO','DESCARTADO','PRECISA_ATENCAO','EXPIRADO','SUBSTITUIDO')),
  justificacao_decisao TEXT, decidido_por TEXT, decidido_em TEXT, estado_visto TEXT,
  motivo_desativacao TEXT, data_desativacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_candidatos_protocolo ON candidatos (empresa_id, protocolo);
