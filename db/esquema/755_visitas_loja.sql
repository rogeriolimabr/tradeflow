-- Módulo CAMPO · VisitaLoja do Base44 (app Campo, função estoqueLoja): resumo da visita à loja com relatório obrigatório, saúde e pontos.
CREATE TABLE IF NOT EXISTS visitas_loja (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  acao_id TEXT NOT NULL REFERENCES acoes_campo (id), acao_nome TEXT, colaborador_id TEXT,
  ponto TEXT NOT NULL, data TEXT NOT NULL, hora TEXT,
  tipo_visita TEXT NOT NULL DEFAULT 'ROTINA' CHECK (tipo_visita IN ('ROTINA', 'REPOSICAO', 'AUDITORIA')),
  trafego_estimado REAL NOT NULL DEFAULT 0 CHECK (trafego_estimado >= 0), abordagens REAL NOT NULL DEFAULT 0 CHECK (abordagens >= 0),
  clientes_novos REAL NOT NULL DEFAULT 0 CHECK (clientes_novos >= 0), vendas_unidades REAL NOT NULL DEFAULT 0 CHECK (vendas_unidades >= 0),
  vendas_valor REAL NOT NULL DEFAULT 0 CHECK (vendas_valor >= 0), devolucoes_unidades REAL NOT NULL DEFAULT 0 CHECK (devolucoes_unidades >= 0),
  frente_loja_score REAL NOT NULL DEFAULT 3 CHECK (frente_loja_score >= 0 AND frente_loja_score <= 5),
  material_pdv_ok INTEGER NOT NULL DEFAULT 1 CHECK (material_pdv_ok IN (0, 1)), concorrente_presente INTEGER NOT NULL DEFAULT 0 CHECK (concorrente_presente IN (0, 1)),
  stock_total REAL NOT NULL DEFAULT 0, itens_em_rutura INTEGER NOT NULL DEFAULT 0, cobertura_dias REAL NOT NULL DEFAULT 0,
  indice_saude INTEGER NOT NULL DEFAULT 0 CHECK (indice_saude >= 0 AND indice_saude <= 100),
  observacoes TEXT, justificacao_sem_sortido TEXT, foto_uri TEXT,
  origem_foto TEXT NOT NULL DEFAULT 'CAMARA' CHECK (origem_foto IN ('CAMARA', 'GALERIA')),
  status TEXT NOT NULL DEFAULT 'ENVIADO' CHECK (status IN ('ENVIADO', 'CONCLUIDO', 'VALIDADO')),
  relatorio_completo INTEGER NOT NULL DEFAULT 0 CHECK (relatorio_completo IN (0, 1)), relatorio_incompleto_motivo TEXT, versao_relatorio TEXT,
  pontos_ganhos INTEGER NOT NULL DEFAULT 0 CHECK (pontos_ganhos >= 0), alertas TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_visitas_loja ON visitas_loja (empresa_id, acao_id, ponto, data);
