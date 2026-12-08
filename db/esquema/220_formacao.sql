-- =====================================================================================
-- Módulo ORGANIZAÇÃO · formação (T25): réplica de Treinamento / RespostaQuiz / CertificadoCurso do Base44.
-- Biblioteca de vídeos (só admin cria), resultado do quiz calculado no servidor, certificado com código único e revogação.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS treinamentos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, youtube_url TEXT NOT NULL, youtube_id TEXT, tema TEXT, descricao TEXT, carga_horaria TEXT,
  publico TEXT NOT NULL DEFAULT 'TODOS' CHECK (publico IN ('TODOS','PROMOTOR','SUPERVISOR')),
  segmento TEXT NOT NULL DEFAULT 'GERAL' CHECK (segmento IN ('GERAL','SUPERMERCADO','BEBIDAS','TELECOM','FARMACIA','ELETRONICA','COSMETICA','LOGISTICA','IDIOMAS','OUTRO')),
  semana INTEGER CHECK (semana IS NULL OR semana BETWEEN 1 AND 52), idioma TEXT,
  oficial INTEGER NOT NULL DEFAULT 1 CHECK (oficial IN (0, 1)), expira_em TEXT,
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','INATIVO')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS respostas_quiz (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  treinamento_id TEXT NOT NULL REFERENCES treinamentos (id), usuario_id TEXT NOT NULL, nome_pessoa TEXT NOT NULL,
  tipo_pessoa TEXT NOT NULL DEFAULT 'PROMOTOR' CHECK (tipo_pessoa IN ('PROMOTOR','SUPERVISOR')),
  acertos INTEGER NOT NULL CHECK (acertos >= 0), total INTEGER NOT NULL CHECK (total > 0),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  aprovado INTEGER NOT NULL DEFAULT 0 CHECK (aprovado IN (0, 1)), data TEXT NOT NULL, descricao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS certificados_curso (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  codigo_unico TEXT NOT NULL, resposta_quiz_id TEXT NOT NULL REFERENCES respostas_quiz (id),
  treinamento_id TEXT, curso_titulo TEXT, usuario_id TEXT NOT NULL, usuario_nome TEXT,
  acertos INTEGER, total INTEGER, score INTEGER, data_conclusao TEXT, data_emissao TEXT,
  estado TEXT NOT NULL DEFAULT 'VALIDO' CHECK (estado IN ('VALIDO','REVOGADO')),
  valido INTEGER NOT NULL DEFAULT 1 CHECK (valido IN (0, 1)),
  revogado_em TEXT, revogado_por TEXT, revogado_por_nome TEXT, motivo TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_certificados_codigo ON certificados_curso (codigo_unico);
CREATE UNIQUE INDEX IF NOT EXISTS ux_certificados_resposta ON certificados_curso (resposta_quiz_id);
