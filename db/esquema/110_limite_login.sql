-- Tentativas de login falhadas (T2): partilhado entre instâncias via base, em vez de memória do processo.
-- id = SHA-256 de "e-mail|IP" (o e-mail e o IP não ficam em claro).
CREATE TABLE IF NOT EXISTS limite_login (
  id     TEXT PRIMARY KEY,
  n      INTEGER NOT NULL,
  inicio INTEGER NOT NULL
);
