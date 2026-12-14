-- CRM · T57f: a tarefa (visita) de prospeção pode pertencer a uma rota (paragem).
ALTER TABLE crm_tarefas_prospeccao ADD COLUMN rota_id TEXT REFERENCES crm_rotas (id);
CREATE INDEX IF NOT EXISTS ix_crm_tarefas_rota ON crm_tarefas_prospeccao (empresa_id, rota_id);
