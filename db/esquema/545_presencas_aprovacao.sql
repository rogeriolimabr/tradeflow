-- Módulo CAMPO · T42k: aprovação da presença (réplica de PENDENTE_APROVACAO / decidir_aprovacao do Base44).
-- A ação passa a poder exigir aprovação; a presença ganha os estados PENDENTE_APROVACAO, APROVADO e CONTESTADO (reconstrução da tabela por causa do CHECK).
ALTER TABLE acoes_campo ADD COLUMN exige_aprovacao_presenca INTEGER NOT NULL DEFAULT 0 CHECK (exige_aprovacao_presenca IN (0, 1));
CREATE TABLE presencas_acao_novo (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT,
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id), colaborador_nome TEXT, ponto TEXT,
  data TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'CHECKIN' CHECK (status IN ('CHECKIN','CONCLUIDO','SAIU_SEM_CONCLUIR','INCOMPLETO','SAIDA_ANTECIPADA','PENDENTE_APROVACAO','APROVADO','CONTESTADO')),
  checkin_em TEXT, checkin_lat REAL, checkin_lng REAL, request_id_checkin TEXT,
  checkout_em TEXT, checkout_lat REAL, checkout_lng REAL, request_id_checkout TEXT,
  checkout_com_pendencias INTEGER NOT NULL DEFAULT 0 CHECK (checkout_com_pendencias IN (0, 1)), pendencias_checkout TEXT,
  motivo_saida TEXT, saida_antecipada INTEGER NOT NULL DEFAULT 0 CHECK (saida_antecipada IN (0, 1)),
  autorizado_por_id TEXT, autorizado_por_nome TEXT, autorizado_em TEXT,
  forcado_por_id TEXT, forcado_por_nome TEXT, forcado_em TEXT, justificativa_fecho TEXT,
  checkout_revertido INTEGER NOT NULL DEFAULT 0 CHECK (checkout_revertido IN (0, 1)),
  checkout_revertido_motivo TEXT, checkout_revertido_por_id TEXT, checkout_revertido_por_nome TEXT, checkout_revertido_em TEXT,
  checkout_original_em TEXT, checkout_original_status TEXT, motivo_reversao TEXT,
  fechado_no_dia_seguinte INTEGER NOT NULL DEFAULT 0 CHECK (fechado_no_dia_seguinte IN (0, 1)), fechado_no_dia_seguinte_em TEXT,
  acao_ponto_id TEXT REFERENCES acao_pontos (id),
  aprovado_por_id TEXT, aprovado_por_nome TEXT, aprovado_em TEXT, motivo_contestacao TEXT, motivo_decisao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
INSERT INTO presencas_acao_novo (id, empresa_id, acao_id, acao_nome, colaborador_id, colaborador_nome, ponto, data, status, checkin_em, checkin_lat, checkin_lng, request_id_checkin,
  checkout_em, checkout_lat, checkout_lng, request_id_checkout, checkout_com_pendencias, pendencias_checkout, motivo_saida, saida_antecipada,
  autorizado_por_id, autorizado_por_nome, autorizado_em, forcado_por_id, forcado_por_nome, forcado_em, justificativa_fecho,
  checkout_revertido, checkout_revertido_motivo, checkout_revertido_por_id, checkout_revertido_por_nome, checkout_revertido_em,
  checkout_original_em, checkout_original_status, motivo_reversao, fechado_no_dia_seguinte, fechado_no_dia_seguinte_em, acao_ponto_id,
  versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por)
SELECT id, empresa_id, acao_id, acao_nome, colaborador_id, colaborador_nome, ponto, data, status, checkin_em, checkin_lat, checkin_lng, request_id_checkin,
  checkout_em, checkout_lat, checkout_lng, request_id_checkout, checkout_com_pendencias, pendencias_checkout, motivo_saida, saida_antecipada,
  autorizado_por_id, autorizado_por_nome, autorizado_em, forcado_por_id, forcado_por_nome, forcado_em, justificativa_fecho,
  checkout_revertido, checkout_revertido_motivo, checkout_revertido_por_id, checkout_revertido_por_nome, checkout_revertido_em,
  checkout_original_em, checkout_original_status, motivo_reversao, fechado_no_dia_seguinte, fechado_no_dia_seguinte_em, acao_ponto_id,
  versao, arquivado, criado_em, criado_por, atualizado_em, atualizado_por
FROM presencas_acao;
DROP TABLE presencas_acao;
ALTER TABLE presencas_acao_novo RENAME TO presencas_acao;
CREATE UNIQUE INDEX IF NOT EXISTS ux_presencas_acao_dia ON presencas_acao (empresa_id, acao_id, colaborador_id, data) WHERE arquivado = 0;
CREATE INDEX IF NOT EXISTS ix_presencas_acao ON presencas_acao (empresa_id, data, status);
