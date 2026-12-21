-- QUERO · uso do assistente (T61b): réplica de UsoAssistente/consumirLimiteAssistente. Livro de usos (uma linha por pedido);
-- utilizador, dia UTC e restantes vêm do servidor; só se acrescenta (não se altera nem arquiva).
CREATE TABLE IF NOT EXISTS quero_uso_assistente (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  user_id TEXT NOT NULL, dia TEXT NOT NULL,
  tipo TEXT NOT NULL DEFAULT 'PERGUNTA' CHECK (tipo IN ('PERGUNTA','TTS')),
  restam INTEGER NOT NULL DEFAULT 0 CHECK (restam >= 0),
  request_id TEXT NOT NULL,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_uso_assistente_request ON quero_uso_assistente (request_id);
-- Atómico entre instâncias: cada uso do dia tem um «restam» distinto (2, 1, 0); dois pedidos simultâneos que leiam o mesmo contador colidem aqui.
CREATE UNIQUE INDEX IF NOT EXISTS ux_quero_uso_assistente_contador ON quero_uso_assistente (user_id, dia, tipo, restam);
CREATE INDEX IF NOT EXISTS ix_quero_uso_assistente_dia ON quero_uso_assistente (user_id, dia, tipo);
