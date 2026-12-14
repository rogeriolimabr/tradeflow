-- CRM · T26b: observações da concorrência em loja (InteligenciaConcorrente do Base44). Preços em Kz inteiros; autor e validade do servidor.
CREATE TABLE IF NOT EXISTS crm_inteligencia_concorrente (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  loja TEXT, visita_id TEXT, usuario_id TEXT NOT NULL, usuario_nome TEXT, foto_url TEXT NOT NULL,
  produto_concorrente TEXT NOT NULL, marca_concorrente TEXT, categoria TEXT, embalagem TEXT, ean TEXT,
  produto_concorrente_id TEXT REFERENCES crm_produtos_concorrentes (id),
  similaridade TEXT CHECK (similaridade IN ('ALTA','MEDIA','BAIXA')),
  preco_observado INTEGER, preco_anterior INTEGER, preco_promocional INTEGER,
  promocao TEXT CHECK (promocao IN ('CONFIRMADA','POSSIVEL','SEM_PROMOCAO')), mecanica_promocional TEXT,
  facings INTEGER, ponto_extra INTEGER NOT NULL DEFAULT 0 CHECK (ponto_extra IN (0, 1)), exposicao TEXT,
  ruptura INTEGER NOT NULL DEFAULT 0 CHECK (ruptura IN (0, 1)),
  confianca TEXT CHECK (confianca IN ('ALTA','MEDIA','BAIXA')), impacto TEXT CHECK (impacto IN ('BAIXO','MEDIO','ALTO','CRITICO')),
  impacto_motivos TEXT, analise TEXT, acao_sugerida TEXT, fontes_web TEXT,
  data_expira TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','ARQUIVADO')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_inteligencia_concorrente ON crm_inteligencia_concorrente (empresa_id, status, criado_em);
