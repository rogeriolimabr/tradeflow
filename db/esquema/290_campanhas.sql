-- =====================================================================================
-- Módulo ORGANIZAÇÃO · campanhas de gamificação (T40): CampanhaGamificacao, ParticipacaoCampanha, VotoCampanha.
-- Estado, votos, vencedor e votante vêm do servidor; um voto por conta e campanha (chave_unica).
-- =====================================================================================
CREATE TABLE IF NOT EXISTS campanhas_gamificacao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, tipo TEXT NOT NULL CHECK (tipo IN ('VIDEO_DICA_OURO','MAIS_ATIVO')),
  cliente_id TEXT NOT NULL REFERENCES empresas (id), cliente_nome TEXT,
  data_inicio TEXT NOT NULL, data_fim TEXT NOT NULL, premio_texto TEXT,
  premio_valor_kz INTEGER NOT NULL DEFAULT 0 CHECK (premio_valor_kz >= 0),
  ativa INTEGER NOT NULL DEFAULT 1 CHECK (ativa IN (0, 1)), tag TEXT, criado_por_id TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS participacoes_campanha (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  campanha_id TEXT NOT NULL REFERENCES campanhas_gamificacao (id), cliente_id TEXT,
  colaborador_id TEXT NOT NULL, colaborador_nome TEXT, post_id TEXT, semana TEXT,
  status TEXT NOT NULL DEFAULT 'RECEBIDA' CHECK (status IN ('RECEBIDA','FINALISTA','VENCEDOR','DESCLASSIFICADA')),
  votos INTEGER NOT NULL DEFAULT 0 CHECK (votos >= 0), desclassificado_motivo TEXT,
  vencedor_confirmado_por TEXT, vencedor_confirmado_em TEXT,
  premio_entregue INTEGER NOT NULL DEFAULT 0 CHECK (premio_entregue IN (0, 1)), chave_unica TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_participacoes_campanha_chave ON participacoes_campanha (empresa_id, chave_unica) WHERE arquivado = 0;
CREATE TABLE IF NOT EXISTS votos_campanha (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  campanha_id TEXT NOT NULL REFERENCES campanhas_gamificacao (id), participacao_id TEXT NOT NULL REFERENCES participacoes_campanha (id),
  votante_id TEXT, votante_nome TEXT, cliente_id TEXT, data TEXT, chave_unica TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_votos_campanha_chave ON votos_campanha (empresa_id, chave_unica) WHERE arquivado = 0;
