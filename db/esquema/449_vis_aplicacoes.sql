-- Módulo CAMPO · Visibilidade PDV (T38e): Vis_Aplicacao do Base44 (material aplicado na loja, com foto antes e depois).
CREATE TABLE IF NOT EXISTS vis_aplicacoes (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  operacao_id TEXT,
  loja_id TEXT NOT NULL REFERENCES lojas (id),
  visita_id TEXT NOT NULL REFERENCES vis_visitas (id),
  acao_id TEXT REFERENCES acoes_campo (id),
  material_id TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('GONDOLA','PONTO_EXTRA','DISPLAY','CARTAZ','BANDEIRA','OUTRO')),
  marca TEXT, posicao TEXT,
  quantidade INTEGER NOT NULL DEFAULT 1 CHECK (quantidade >= 1 AND quantidade <= 10000),
  foto_antes TEXT, foto_depois TEXT,
  usuario_id TEXT, usuario_nome TEXT, data_hora TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_vis_aplicacoes_op ON vis_aplicacoes (empresa_id, operacao_id) WHERE operacao_id IS NOT NULL AND arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_vis_aplicacoes ON vis_aplicacoes (empresa_id, loja_id, visita_id);
