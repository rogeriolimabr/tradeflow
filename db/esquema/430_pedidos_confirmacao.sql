-- Módulo CAMPO · pedidos de confirmação ao supervisor (T37): ApprovalRequest do Base44 (decidirPedidoSupervisor).
CREATE TABLE IF NOT EXISTS pedidos_confirmacao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  tipo TEXT, titulo TEXT NOT NULL, descricao TEXT,
  ligado_tipo TEXT, ligado_id TEXT, ligado_nome TEXT, loja_nome TEXT,
  colaborador_id TEXT, colaborador_nome TEXT, prioridade TEXT NOT NULL DEFAULT 'NORMAL' CHECK (prioridade IN ('BAIXA','NORMAL','ALTA','URGENTE')),
  supervisor_destinatario_nome TEXT, foto_url TEXT, gps_lat REAL, gps_lng REAL, gps_distancia_m REAL,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','EM_ANALISE','APROVADO','REPROVADO')),
  motivo_decisao TEXT, resolvido_por TEXT, resolvido_por_id TEXT, resolvido_em TEXT, nota_resolucao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_pedidos_confirmacao ON pedidos_confirmacao (empresa_id, status);
