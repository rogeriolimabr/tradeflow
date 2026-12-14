-- Módulo CAMPO · T43: integridade dos cupões (ErroCupaoDetectado e PendenciaCupao do Base44, app Campo).
CREATE TABLE IF NOT EXISTS erros_cupao_detectado (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  tipo_erro TEXT NOT NULL CHECK (tipo_erro IN ('SALDO_NEGATIVO', 'DUPLICADO', 'FORA_SERIE', 'SEM_ENTREGA', 'SERIE_SOBREPOSTA', 'TALAO_DIVERGENTE', 'OUTRO')),
  severidade TEXT NOT NULL DEFAULT 'media' CHECK (severidade IN ('baixa', 'media', 'alta', 'critica')),
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, loja_nome TEXT, numero_afetado TEXT,
  descricao TEXT, caminho_resolucao TEXT, acao_sugerida TEXT, quem_entregou TEXT, quem_recebeu TEXT, movimentos_ids TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'EM_ANALISE', 'CORRIGIDO', 'IGNORADO', 'FALSO_POSITIVO')),
  corrigido_por_id TEXT, corrigido_por_nome TEXT, corrigido_em TEXT, nota_correcao TEXT, batch_id TEXT, data_analise TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_erros_cupao_detectado ON erros_cupao_detectado (empresa_id, acao_id, status);
CREATE TABLE IF NOT EXISTS pendencias_cupao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, loja_nome TEXT, data TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('DIVERGENCIA_CONFERENCIA', 'FECHO_DECLARADO_DIVERGENTE')),
  mensagem TEXT NOT NULL, registros_envolvidos TEXT, saldo_sistema REAL NOT NULL DEFAULT 0, declarado REAL NOT NULL DEFAULT 0,
  resolvido INTEGER NOT NULL DEFAULT 0 CHECK (resolvido IN (0, 1)), resolvido_por_id TEXT, resolvido_por_nome TEXT, resolvido_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pendencias_cupao ON pendencias_cupao (empresa_id, acao_id, resolvido);
