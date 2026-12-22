-- Módulo CAMPO · T42w: regra de pontuação do campo (RegraPontuacaoCampo do Base44).
CREATE TABLE IF NOT EXISTS regras_pontuacao_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, acao_id TEXT REFERENCES acoes_campo (id), ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  pontos_checkin INTEGER NOT NULL DEFAULT 5, pontos_checkin_pontual INTEGER NOT NULL DEFAULT 3,
  pontos_checkout INTEGER NOT NULL DEFAULT 5, pontos_checkout_pontual INTEGER NOT NULL DEFAULT 2,
  pontos_atividade INTEGER NOT NULL DEFAULT 2, pontos_substituicao INTEGER NOT NULL DEFAULT 5,
  pontos_quiz_max INTEGER NOT NULL DEFAULT 20, bonus_dia_completo INTEGER NOT NULL DEFAULT 5,
  atualizado_por_nome TEXT, atualizado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_regras_pontuacao_campo ON regras_pontuacao_campo (empresa_id, acao_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_regras_pontuacao_ativa ON regras_pontuacao_campo (empresa_id, IFNULL(acao_id, '')) WHERE arquivado = 0 AND ativo = 1;
