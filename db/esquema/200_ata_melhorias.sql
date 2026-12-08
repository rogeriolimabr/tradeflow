-- =====================================================================================
-- Módulo ORGANIZAÇÃO · ata diária de melhorias (T24): réplica de AtaMelhoria / AssinaturaAta do Base44.
-- A ata e as perguntas são por empresa (só o admin as cria); a assinatura com o quiz é por colaborador e ata.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS atas_melhorias (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  data TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  titulo TEXT NOT NULL, conteudo TEXT, melhorias TEXT,
  status TEXT NOT NULL DEFAULT 'ATIVA' CHECK (status IN ('ATIVA','EXPIRADA')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_atas_data ON atas_melhorias (empresa_id, data) WHERE arquivado = 0;
CREATE TABLE IF NOT EXISTS ata_perguntas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  ata_id TEXT NOT NULL REFERENCES atas_melhorias (id), ordem INTEGER NOT NULL DEFAULT 1 CHECK (ordem BETWEEN 1 AND 20),
  enunciado TEXT NOT NULL, opcao_a TEXT NOT NULL, opcao_b TEXT NOT NULL, opcao_c TEXT, opcao_d TEXT,
  resposta_correta TEXT NOT NULL CHECK (resposta_correta IN ('A','B','C','D')), explicacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_ata_perguntas_ordem ON ata_perguntas (ata_id, ordem) WHERE arquivado = 0;
CREATE TABLE IF NOT EXISTS ata_assinaturas (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL REFERENCES empresas (id),
  ata_id TEXT NOT NULL REFERENCES atas_melhorias (id), ata_data TEXT, user_id TEXT NOT NULL, user_nome TEXT,
  assinatura_url TEXT NOT NULL, respostas TEXT NOT NULL,
  quiz_acertos INTEGER NOT NULL DEFAULT 0, quiz_total INTEGER NOT NULL DEFAULT 0, quiz_aprovado INTEGER NOT NULL DEFAULT 0 CHECK (quiz_aprovado IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'REPROVADO' CHECK (status IN ('LIBERADO','REPROVADO')),
  tentativas INTEGER NOT NULL DEFAULT 1, data_assinatura TEXT, data_liberacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_ata_assinaturas ON ata_assinaturas (ata_id, user_id) WHERE arquivado = 0;
