-- Módulo CAMPO · T43: mecânica de vouchers de uma ação (MecanicaVoucher do Base44, app Campo).
CREATE TABLE IF NOT EXISTS mecanicas_voucher (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  embalagens_por_voucher INTEGER NOT NULL DEFAULT 1, limite_vouchers_por_participante INTEGER NOT NULL DEFAULT 0, voucher_max_por_dia INTEGER NOT NULL DEFAULT 0,
  descricao_mecanica TEXT, ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  configurado_por_id TEXT, configurado_por_nome TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_mecanicas_voucher ON mecanicas_voucher (empresa_id, acao_id);
