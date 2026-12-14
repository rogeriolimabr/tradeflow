-- Módulo CAMPO · T43: participante da troca de vouchers (ParticipanteVoucher do Base44, app Campo).
CREATE TABLE IF NOT EXISTS participantes_voucher (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  troca_id TEXT NOT NULL REFERENCES faturas_troca (id), loja_nome TEXT, numero_factura TEXT, data_factura TEXT, valor_factura REAL,
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, user_id TEXT,
  nome_completo TEXT NOT NULL, genero TEXT NOT NULL DEFAULT 'Outro' CHECK (genero IN ('M', 'F', 'Outro')), telefone TEXT NOT NULL,
  embalagens_lista TEXT NOT NULL, qtd_embalagens REAL NOT NULL DEFAULT 0, qtd_vouchers REAL NOT NULL DEFAULT 0,
  estado_troca TEXT NOT NULL DEFAULT 'EM_REVISAO' CHECK (estado_troca IN ('VALIDA', 'EM_REVISAO', 'ANULADA')),
  anulado_por_id TEXT, anulado_por_nome TEXT, motivo_anulacao TEXT, anulado_em TEXT,
  observacoes TEXT, data TEXT, hora TEXT, request_id TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  UNIQUE (empresa_id, request_id)
);
CREATE INDEX IF NOT EXISTS ix_participantes_voucher ON participantes_voucher (empresa_id, acao_id, telefone);
