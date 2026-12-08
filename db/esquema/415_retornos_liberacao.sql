-- KUBUKA · retorno de mercadoria (T57d): quantidade a libertar da quarentena e atribuição do responsável pelo transporte.
ALTER TABLE kubuka_retornos ADD COLUMN liberacao_quantidade REAL;
ALTER TABLE kubuka_retornos ADD COLUMN atribuicao_responsavel_id TEXT;
ALTER TABLE kubuka_retornos ADD COLUMN atribuicao_motivo TEXT;
