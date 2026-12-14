-- Módulo CAMPO · T43: fatura de troca de vouchers (FaturaTroca do Base44, app Campo).
CREATE TABLE IF NOT EXISTS faturas_troca (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  numero_original TEXT NOT NULL, numero_normalizado TEXT, numero_match TEXT,
  loja_nome TEXT NOT NULL, nif_loja TEXT, data_fatura TEXT, valor_kz REAL NOT NULL DEFAULT 0,
  foto_url TEXT, foto_hash TEXT, colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, user_id TEXT, dispositivo TEXT,
  estado TEXT NOT NULL DEFAULT 'EM_REVISAO' CHECK (estado IN ('VALIDA', 'EM_REVISAO', 'ANULADA')),
  foto_reutilizada_mesma_fatura INTEGER NOT NULL DEFAULT 0 CHECK (foto_reutilizada_mesma_fatura IN (0, 1)),
  conferido_por_id TEXT, conferido_por_nome TEXT, conferido_em TEXT, motivo_revisao TEXT, data TEXT, hora TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_faturas_troca ON faturas_troca (empresa_id, acao_id, numero_match);
