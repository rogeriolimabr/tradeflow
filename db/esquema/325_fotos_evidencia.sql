-- Módulo CAMPO · fotos do check: expiração (35 dias) e carimbos do arquivo de evidência (T18).
ALTER TABLE fotos_visita ADD COLUMN expira_em TEXT;
ALTER TABLE fotos_visita ADD COLUMN arquivado_motivo TEXT;
ALTER TABLE fotos_visita ADD COLUMN arquivado_em TEXT;
ALTER TABLE fotos_visita ADD COLUMN arquivado_por TEXT;
