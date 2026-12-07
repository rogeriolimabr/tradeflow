-- Registo de alterações para a réplica (decisão D11): cada escrita enviada ao Turso acrescenta uma linha.
-- As outras instâncias leem daqui o que mudou desde a última vez (seq) e atualizam a sua cópia local.
-- Na base local fica vazia: só a base central (Turso) a preenche.
CREATE TABLE IF NOT EXISTS tf_alteracoes (
  seq          INTEGER PRIMARY KEY AUTOINCREMENT,
  tabela       TEXT NOT NULL,
  registro_id  TEXT,
  em           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
