-- Módulo ACESSO · "Ver como função" (TVERCOMO): estado do modo na sessão do servidor. Uma linha por sessão; cai com ela.
CREATE TABLE IF NOT EXISTS ver_como (
  id         TEXT PRIMARY KEY REFERENCES sessoes (id) ON DELETE CASCADE,  -- o id da sessão (hash do token)
  usuario_id TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  empresa_id TEXT NOT NULL,
  funcao     TEXT NOT NULL,
  inicio     INTEGER NOT NULL,
  expira_em  INTEGER NOT NULL
);
