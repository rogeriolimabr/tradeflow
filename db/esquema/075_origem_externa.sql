-- =====================================================================================
-- NÚCLEO · origem externa (migração sem perda e sem duplicação)
-- Cada registro trazido de outro sistema (ex.: Base44) fica ligado ao seu id de origem e
-- guarda o JSON original completo. Assim:
--   · uma nova importação reconhece o que já veio e NÃO cria duplicados;
--   · nenhum campo antigo se perde, mesmo os que o sistema novo já não usa;
--   · o que não pôde ser ligado (ex.: pessoa desconhecida) fica guardado com o motivo.
-- Só de acréscimo: nunca se apaga; a única alteração aceite é ligar mais tarde um registro
-- que ficou NAO_IMPORTADO (ex.: depois de cadastrar a pessoa que faltava). Os dados originais não mudam.
-- =====================================================================================

CREATE TABLE IF NOT EXISTS origem_externa (
  sistema      TEXT NOT NULL,                 -- ex.: 'base44'
  entidade     TEXT NOT NULL,                 -- nome da entidade na origem (ex.: 'CheckDiario')
  origem_id    TEXT NOT NULL,                 -- id do registro na origem
  recurso      TEXT,                          -- cadastro de destino (NULL = não importado)
  registro_id  TEXT,                          -- id no TradeFlow (NULL = não importado)
  situacao     TEXT NOT NULL CHECK (situacao IN ('IMPORTADO', 'REUTILIZADO', 'NAO_IMPORTADO')),
  motivo       TEXT,                          -- porque foi reutilizado ou não importado
  dados        TEXT NOT NULL,                 -- JSON original, completo
  importado_em TEXT NOT NULL,
  PRIMARY KEY (sistema, entidade, origem_id),
  CHECK ((situacao = 'NAO_IMPORTADO') = (registro_id IS NULL))
);
CREATE INDEX IF NOT EXISTS ix_origem_externa_registro ON origem_externa (recurso, registro_id);

CREATE TRIGGER IF NOT EXISTS origem_externa_sem_update BEFORE UPDATE ON origem_externa
WHEN OLD.situacao <> 'NAO_IMPORTADO' OR NEW.dados IS NOT OLD.dados
  OR NEW.sistema IS NOT OLD.sistema OR NEW.entidade IS NOT OLD.entidade OR NEW.origem_id IS NOT OLD.origem_id
BEGIN SELECT RAISE(ABORT, 'origem_externa é só de acréscimo (só se pode ligar um registro NAO_IMPORTADO).'); END;
CREATE TRIGGER IF NOT EXISTS origem_externa_sem_delete BEFORE DELETE ON origem_externa
BEGIN SELECT RAISE(ABORT, 'origem_externa é só de acréscimo.'); END;
