-- Módulo ORGANIZAÇÃO · cadastro da equipa (T53): réplica de CadastroEquipa do Base44 (preparar o acesso antes de a pessoa existir).
-- Estado do convite e do acesso só do servidor; permissões operacionais só para VENDEDOR; matrícula USR-NNNNNN.
CREATE TABLE IF NOT EXISTS cadastros_equipa (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  matricula TEXT NOT NULL, nome TEXT NOT NULL, email TEXT NOT NULL,
  funcao TEXT NOT NULL DEFAULT 'VENDEDOR' CHECK (funcao IN ('ADMIN','GESTOR','COORDENADORA','SUPERVISOR','VENDEDOR','MOTORISTA','ARMAZEM','FINANCEIRO','MARKETING','CLIENTE')),
  supervisor_id TEXT REFERENCES colaboradores (id), conta_contratante_id TEXT REFERENCES empresas (id),
  pode_aprovar INTEGER NOT NULL DEFAULT 0 CHECK (pode_aprovar IN (0, 1)),
  pode_exportar INTEGER NOT NULL DEFAULT 0 CHECK (pode_exportar IN (0, 1)),
  alcance_conta INTEGER NOT NULL DEFAULT 0 CHECK (alcance_conta IN (0, 1)),
  pode_marketing INTEGER NOT NULL DEFAULT 0 CHECK (pode_marketing IN (0, 1)),
  pode_recebimentos INTEGER NOT NULL DEFAULT 0 CHECK (pode_recebimentos IN (0, 1)),
  pode_cancelar_pedido INTEGER NOT NULL DEFAULT 0 CHECK (pode_cancelar_pedido IN (0, 1)),
  estado_convite TEXT NOT NULL DEFAULT 'POR_CONVIDAR' CHECK (estado_convite IN ('POR_CONVIDAR','PENDENTE','ACEITE','EXPIRADO','CANCELADO')),
  estado_acesso TEXT NOT NULL DEFAULT 'A_CONFIGURAR' CHECK (estado_acesso IN ('A_CONFIGURAR','ATIVO','INATIVO')),
  user_id TEXT, observacoes TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_cadastros_equipa_email ON cadastros_equipa (empresa_id, email) WHERE arquivado = 0;
CREATE UNIQUE INDEX IF NOT EXISTS ux_cadastros_equipa_matricula ON cadastros_equipa (empresa_id, matricula);
