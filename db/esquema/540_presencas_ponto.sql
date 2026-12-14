-- Módulo CAMPO · T42j: a presença da ação aponta para o ponto da ação (opcional).
ALTER TABLE presencas_acao ADD COLUMN acao_ponto_id TEXT REFERENCES acao_pontos (id);
