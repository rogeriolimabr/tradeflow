-- QUERO · devolução de cliente abate o valor da venda (T52g): réplica do abate de entregaOlive 'registar_devolucao_cliente'.
-- valor_abatido = Kz abatidos ao saldo da venda (evento DEVOLUCAO_RECEBIDA), só do servidor; aviso_financeiro explica o limite.
ALTER TABLE quero_devolucoes_cliente ADD COLUMN valor_abatido INTEGER NOT NULL DEFAULT 0 CHECK (valor_abatido >= 0);
ALTER TABLE quero_devolucoes_cliente ADD COLUMN aviso_financeiro TEXT;
