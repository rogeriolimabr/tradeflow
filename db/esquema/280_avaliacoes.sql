-- =====================================================================================
-- Módulo ORGANIZAÇÃO · avaliações (T36): réplica de AvaliacaoSupervisor e AvaliacaoSemanalOperacional do Base44.
-- Notas, classificação, avaliador, semana e histórico vêm do servidor; a avaliação semanal não se substitui.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS avaliacoes_supervisor (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  supervisor_id TEXT NOT NULL REFERENCES colaboradores (id), supervisor_nome TEXT, supervisor_user_id TEXT,
  tipo_periodo TEXT NOT NULL DEFAULT 'MENSAL' CHECK (tipo_periodo IN ('SEMANAL','MENSAL','PERSONALIZADO')),
  periodo_inicio TEXT NOT NULL, periodo_fim TEXT NOT NULL,
  criterios TEXT NOT NULL, nota_final REAL CHECK (nota_final IS NULL OR (nota_final >= 1 AND nota_final <= 5)), classificacao TEXT,
  pontos_fortes TEXT, pontos_melhorar TEXT, plano_acao TEXT, responsavel_plano TEXT, prazo_plano TEXT,
  status TEXT NOT NULL DEFAULT 'CONCLUIDA' CHECK (status IN ('PENDENTE','CONCLUIDA','PLANO_ATRASADO')),
  evidencias_ids TEXT, avaliador_user_id TEXT, avaliador_nome TEXT, avaliador_role TEXT, historico TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS avaliacoes_semanais (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT, funcao TEXT,
  semana_inicio TEXT NOT NULL, semana_fim TEXT NOT NULL,
  criterios TEXT NOT NULL, nota_final REAL CHECK (nota_final IS NULL OR (nota_final >= 0 AND nota_final <= 100)),
  cobertura_criterios INTEGER CHECK (cobertura_criterios IS NULL OR (cobertura_criterios >= 0 AND cobertura_criterios <= 100)), classificacao TEXT,
  orientacao TEXT NOT NULL, plano_acao TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'FINALIZADA' CHECK (status IN ('FINALIZADA','INSUFICIENTE')),
  avaliador_user_id TEXT, avaliador_nome TEXT, avaliador_role TEXT, chave_semanal TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_avaliacoes_semanais_chave ON avaliacoes_semanais (empresa_id, chave_semanal) WHERE arquivado = 0;
