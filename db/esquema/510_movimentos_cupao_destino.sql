-- Módulo CAMPO · T43c: promotora de destino da transferência de cupões (o par do destino cria-se no servidor).
ALTER TABLE movimentos_cupao ADD COLUMN destino_promotora_id TEXT REFERENCES colaboradores (id);
ALTER TABLE movimentos_cupao ADD COLUMN destino_promotora_nome TEXT;
