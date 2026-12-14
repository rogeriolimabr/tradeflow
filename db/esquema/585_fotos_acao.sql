-- Módulo CAMPO · T44: fotos da ação (FotoAcao de fotosAcaoCampo do Base44, app Campo).
CREATE TABLE IF NOT EXISTS fotos_acao (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, ponto_nome TEXT,
  colaborador_id TEXT REFERENCES colaboradores (id), promotora_nome TEXT, promotora_user_id TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('ENTREGA_CUPOM','TROCA','EXECUCAO','CHECKIN')), referencia TEXT,
  file_uri TEXT NOT NULL, lat REAL, lng REAL, precisao_m REAL NOT NULL DEFAULT 0, distancia_loja_m REAL NOT NULL DEFAULT 0,
  data_local TEXT, hora_local TEXT, origem TEXT NOT NULL DEFAULT 'ONLINE' CHECK (origem IN ('ONLINE','OFFLINE')),
  estado TEXT NOT NULL DEFAULT 'ENVIADA' CHECK (estado IN ('ENVIADA','PENDENTE','FALHOU','POR_CLASSIFICAR')),
  tentativas INTEGER NOT NULL DEFAULT 0, descricao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_fotos_acao ON fotos_acao (empresa_id, acao_id, data_local);
