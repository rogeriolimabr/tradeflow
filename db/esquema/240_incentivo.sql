-- =====================================================================================
-- Módulo ORGANIZAÇÃO · plano de incentivo (T31): réplica de PlanoIncentivo / PremioIncentivo do Base44.
-- Um plano por cliente e mês (chave_unica); valores em Kz inteiros; total e fecho carimbados pelo servidor.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS planos_incentivo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  cliente_id TEXT NOT NULL REFERENCES empresas (id), cliente_nome TEXT,
  mes TEXT NOT NULL CHECK (mes GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  titulo TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO','FECHADO')),
  pts_visita INTEGER NOT NULL DEFAULT 5 CHECK (pts_visita >= 0),
  pts_checkin INTEGER NOT NULL DEFAULT 5 CHECK (pts_checkin >= 0),
  pts_foto INTEGER NOT NULL DEFAULT 2 CHECK (pts_foto >= 0),
  pts_ponto_extra INTEGER NOT NULL DEFAULT 10 CHECK (pts_ponto_extra >= 0),
  pts_ocorrencia_foto INTEGER NOT NULL DEFAULT 10 CHECK (pts_ocorrencia_foto >= 0),
  pts_assiduidade_max INTEGER NOT NULL DEFAULT 20 CHECK (pts_assiduidade_max >= 0),
  pts_post_rede INTEGER NOT NULL DEFAULT 3 CHECK (pts_post_rede >= 0),
  desconto_erro INTEGER NOT NULL DEFAULT 10 CHECK (desconto_erro >= 0),
  peso_venda_kz INTEGER NOT NULL DEFAULT 1000 CHECK (peso_venda_kz >= 1),
  dias_previstos INTEGER NOT NULL DEFAULT 26 CHECK (dias_previstos BETWEEN 1 AND 31),
  total_kz INTEGER NOT NULL DEFAULT 0 CHECK (total_kz >= 0),
  fechado_em TEXT, fechado_por TEXT, fechado_por_id TEXT,
  descricao TEXT, chave_unica TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_planos_incentivo_chave ON planos_incentivo (empresa_id, chave_unica) WHERE arquivado = 0;
CREATE TABLE IF NOT EXISTS premios_incentivo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  plano_id TEXT NOT NULL REFERENCES planos_incentivo (id),
  cliente_id TEXT, cliente_nome TEXT, mes TEXT,
  categoria TEXT NOT NULL DEFAULT 'PROMOTOR_PROATIVO' CHECK (categoria IN ('PROMOTOR_PROATIVO','PONTUALIDADE','PREMIO_ESPECIAL')),
  posicao INTEGER CHECK (posicao IS NULL OR posicao >= 1),
  promotor_nome TEXT, promotor_user_id TEXT,
  valor_kz INTEGER NOT NULL DEFAULT 0 CHECK (valor_kz >= 0),
  kit TEXT, detalhe TEXT,
  mencao_honrosa INTEGER NOT NULL DEFAULT 0 CHECK (mencao_honrosa IN (0, 1)),
  is_coletivo INTEGER NOT NULL DEFAULT 0 CHECK (is_coletivo IN (0, 1)),
  atribuido INTEGER NOT NULL DEFAULT 0 CHECK (atribuido IN (0, 1)),
  score_total INTEGER NOT NULL DEFAULT 0 CHECK (score_total >= 0),
  ordem INTEGER NOT NULL DEFAULT 0,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_premios_incentivo_plano ON premios_incentivo (empresa_id, plano_id);
