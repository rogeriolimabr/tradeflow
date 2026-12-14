-- CRM · T62f: levantamento comercial do cliente (LevantamentoCliente do Base44). São declarações do cliente, nunca movimentos financeiros.
CREATE TABLE IF NOT EXISTS crm_levantamentos_cliente (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  cliente_id TEXT NOT NULL REFERENCES crm_clientes (id), cliente_nome TEXT, conta_contratante_id TEXT,
  vendedor_user_id TEXT NOT NULL, vendedor_nome TEXT, data_hora TEXT NOT NULL,
  tipo_estabelecimento TEXT, responsavel TEXT, responsavel_funcao TEXT, telefone TEXT, whatsapp TEXT,
  provincia TEXT, municipio TEXT, bairro TEXT, endereco_referencia TEXT,
  status_comercial TEXT CHECK (status_comercial IN ('PROSPECT','EM_NEGOCIACAO','ATIVO','INATIVO')),
  origens_json TEXT, observacoes TEXT,
  origem_dados TEXT NOT NULL DEFAULT 'DECLARACAO_DO_CLIENTE', request_id TEXT NOT NULL,
  is_teste INTEGER NOT NULL DEFAULT 0 CHECK (is_teste IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_crm_levantamentos_cliente ON crm_levantamentos_cliente (empresa_id, cliente_id, data_hora);
