-- CRM · rotas de visita e prospeção (T57f): réplica de Rota (rotaOlive). Código ROTA-NNNNNN do servidor; execução PLANEADA → INICIADA → CONCLUIDA.
CREATE TABLE IF NOT EXISTS crm_rotas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  codigo TEXT NOT NULL, nome TEXT NOT NULL, data TEXT NOT NULL,
  modalidade TEXT NOT NULL DEFAULT 'VISITA_CLIENTES' CHECK (modalidade IN ('VISITA_CLIENTES','PROSPECCAO','MISTA')),
  vendedor_user_id TEXT, vendedor_nome TEXT, observacoes TEXT,
  provincia TEXT, municipio TEXT, bairro TEXT, endereco_referencia TEXT,
  objetivo_estabelecimentos INTEGER NOT NULL DEFAULT 0 CHECK (objetivo_estabelecimentos BETWEEN 0 AND 999), objetivo_prospeccao TEXT,
  latitude REAL, longitude REAL,
  status_execucao TEXT NOT NULL DEFAULT 'PLANEADA' CHECK (status_execucao IN ('PLANEADA','INICIADA','CONCLUIDA')),
  iniciada_em TEXT, concluida_em TEXT, request_id TEXT NOT NULL,
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_rotas_codigo ON crm_rotas (empresa_id, codigo);
CREATE UNIQUE INDEX IF NOT EXISTS ux_crm_rotas_request ON crm_rotas (empresa_id, request_id);
