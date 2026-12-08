-- Módulo CAMPO · SLA configurável (T13h): horas por tipo de ocorrência ou por prioridade (SlaConfig do Base44).
CREATE TABLE IF NOT EXISTS sla_config (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  entidade TEXT NOT NULL DEFAULT 'OCORRENCIA' CHECK (entidade IN ('OCORRENCIA','CHECK_DIARIO')),
  categoria TEXT, prioridade TEXT CHECK (prioridade IS NULL OR prioridade IN ('BAIXA','MEDIA','ALTA','URGENTE','CRITICA')),
  sla_horas INTEGER NOT NULL CHECK (sla_horas BETWEEN 1 AND 720),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (categoria IS NOT NULL OR prioridade IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_sla_config_regra ON sla_config (empresa_id, entidade, IFNULL(categoria, ''), IFNULL(prioridade, '')) WHERE arquivado = 0;
