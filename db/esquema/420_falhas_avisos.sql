-- Módulo CAMPO · falhas de gravação do stock e avisos de atenção (T28): FalhaGuardarStock e AvisoAtencao do Base44.
CREATE TABLE IF NOT EXISTS falhas_stock (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  protocolo_codigo TEXT NOT NULL, data_hora TEXT NOT NULL,
  usuario_id TEXT, usuario_nome TEXT, colaborador_id TEXT REFERENCES colaboradores (id),
  loja_id TEXT REFERENCES lojas (id), produto TEXT, ean_bipado TEXT, check_diario_id TEXT REFERENCES checks_diarios (id),
  etapa TEXT CHECK (etapa IS NULL OR etapa IN ('AUTH','EMPRESA','ROLE','LOJA','CHECK_ID','CHECK_EXISTS','EMPRESA_MATCH','ITEMS','BULK_CREATE','CONFIRMACAO','CONFIRMACAO_COUNT')),
  motivo TEXT NOT NULL, mensagem_tecnica TEXT,
  tentativas INTEGER NOT NULL DEFAULT 1 CHECK (tentativas >= 1),
  status_sincronizacao TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status_sincronizacao IN ('PENDENTE','SINCRONIZADO','FALHA_PERMANENTE')),
  ultima_acao TEXT, responsavel_id TEXT, responsavel_nome TEXT,
  resolvido INTEGER NOT NULL DEFAULT 0 CHECK (resolvido IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_falhas_stock_protocolo ON falhas_stock (empresa_id, protocolo_codigo);
CREATE TABLE IF NOT EXISTS avisos_atencao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, descricao TEXT,
  tipo TEXT NOT NULL DEFAULT 'AVISO_GERAL' CHECK (tipo IN ('VENCIMENTO','AVISO_GERAL','AVISO_EMPRESA','PROCEDIMENTO','ATA_PRESENCA','URGENTE')),
  cliente_nome TEXT, urgente INTEGER NOT NULL DEFAULT 0 CHECK (urgente IN (0, 1)),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  link_rota TEXT, link_label TEXT, vencimento_id TEXT REFERENCES vencimentos (id),
  cor_acento TEXT NOT NULL DEFAULT '#E30613' CHECK (cor_acento GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'),
  data_expiracao TEXT, total_assinaturas INTEGER NOT NULL DEFAULT 0 CHECK (total_assinaturas >= 0),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (tipo <> 'VENCIMENTO' OR vencimento_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS ix_avisos_atencao ON avisos_atencao (empresa_id, ativo);
