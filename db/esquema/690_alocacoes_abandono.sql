-- Módulo CAMPO · T41h: substituição por abandono (substituirEquipeCampo do Base44).
ALTER TABLE alocacoes_acao ADD COLUMN abandono INTEGER NOT NULL DEFAULT 0 CHECK (abandono IN (0, 1));
ALTER TABLE alocacoes_acao ADD COLUMN abandono_presencas_fechadas INTEGER;
ALTER TABLE alocacoes_acao ADD COLUMN abandono_cupoes_perdidos INTEGER;
ALTER TABLE alocacoes_acao ADD COLUMN abandono_trocas_em_revisao INTEGER;
