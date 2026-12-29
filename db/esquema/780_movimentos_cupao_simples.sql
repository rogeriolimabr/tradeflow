-- Módulo CAMPO · registo simples de cupão entregue ao consumidor, sem venda nem troca (T43x): réplica de registar_cupao_simples.
ALTER TABLE movimentos_cupao ADD COLUMN registo_simples INTEGER NOT NULL DEFAULT 0;
