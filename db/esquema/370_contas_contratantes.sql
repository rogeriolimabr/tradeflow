-- CRM · contas contratantes (T58b): réplica de ContaContratante do Base44 (conta do cliente no portal).
-- A liberação operacional (operações reais) só a administração altera, pela ação `liberar`; nunca se apaga.
CREATE TABLE IF NOT EXISTS contas_contratantes (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  nome TEXT NOT NULL, nif TEXT, email TEXT, telefone TEXT, endereco TEXT,
  plano TEXT NOT NULL DEFAULT 'BASICO' CHECK (plano IN ('BASICO','PRO','ENTERPRISE')),
  status TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','INATIVO')),
  modulos_visiveis TEXT,
  ocultar_valores INTEGER NOT NULL DEFAULT 0 CHECK (ocultar_valores IN (0, 1)),
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  liberacao_operacional INTEGER NOT NULL DEFAULT 0 CHECK (liberacao_operacional IN (0, 1)),
  liberacao_em TEXT, liberacao_por TEXT, liberacao_ambito TEXT,
  observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
