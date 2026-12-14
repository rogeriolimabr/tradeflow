-- Módulo CAMPO · T49a: pedidos de acesso e contas sem perfil (PedidoAcessoCampo e ContaSemPerfilCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS pedidos_acesso_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  user_id TEXT NOT NULL, email TEXT NOT NULL, nome TEXT, tipo TEXT NOT NULL DEFAULT 'PEDIDO' CHECK (tipo IN ('PEDIDO','ALERTA_403')),
  rota TEXT, entidade TEXT, operacao TEXT, motivo TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','APROVADO','REJEITADO','RESOLVIDO')),
  resolvido_por_id TEXT, resolvido_por_nome TEXT, resolvido_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_acesso_campo ON pedidos_acesso_campo (empresa_id, status);
CREATE TABLE IF NOT EXISTS contas_sem_perfil_campo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  user_id TEXT NOT NULL, email TEXT NOT NULL, nome TEXT, ultimo_acesso TEXT, rota TEXT,
  marcado_duplicado INTEGER NOT NULL DEFAULT 0 CHECK (marcado_duplicado IN (0, 1)), email_correto TEXT,
  marcado_por_id TEXT, marcado_por_nome TEXT, marcado_em TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_contas_sem_perfil_campo ON contas_sem_perfil_campo (empresa_id, user_id);
