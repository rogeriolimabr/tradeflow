-- =====================================================================================
-- Módulo CAMPO · ocorrências (ruptura, validade, preço, material, problema na loja…)
-- Fluxo: ABERTA → ATRIBUIDA → EM_TRATAMENTO → EVIDENCIA_ENVIADA → EM_VALIDACAO → ENCERRADA
--        (ou CORRECAO_SOLICITADA → volta ao tratamento). Repetições não criam outra ocorrência:
--        somam no contador da que está aberta (uma aberta por loja + produto + tipo).
-- =====================================================================================
CREATE TABLE IF NOT EXISTS ocorrencias (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  titulo            TEXT NOT NULL,
  tipo              TEXT NOT NULL CHECK (tipo IN ('RUPTURA', 'VALIDADE', 'STOCK', 'PRECO', 'ATRASO', 'MATERIAL_POP', 'PROBLEMA_LOJA', 'OUTRO')),
  prioridade        TEXT NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('BAIXA', 'MEDIA', 'ALTA', 'URGENTE', 'CRITICA')),
  status            TEXT NOT NULL DEFAULT 'ABERTA' CHECK (status IN ('ABERTA', 'ATRIBUIDA', 'EM_TRATAMENTO', 'EVIDENCIA_ENVIADA', 'EM_VALIDACAO', 'CORRECAO_SOLICITADA', 'ENCERRADA', 'DUPLICADA')),
  origem            TEXT NOT NULL DEFAULT 'CAMPO' CHECK (origem IN ('CAMPO', 'SISTEMA')),
  descricao         TEXT,
  loja_id           TEXT REFERENCES lojas (id),
  produto_id        TEXT REFERENCES produtos (id),
  produto_descricao TEXT,
  visita_id         TEXT REFERENCES visitas (id),
  levantamento_id   TEXT REFERENCES levantamentos (id),
  colaborador_id    TEXT REFERENCES colaboradores (id),     -- quem reportou
  responsavel_id    TEXT REFERENCES colaboradores (id),     -- quem resolve
  data_ocorrencia   TEXT,
  prazo             TEXT,
  contador          INTEGER NOT NULL DEFAULT 1 CHECK (contador >= 1),   -- quantas vezes foi reportada
  ultima_em         TEXT,
  foto              TEXT,
  evidencia         TEXT,
  evidencia_descricao TEXT,
  comentario_gestor TEXT,
  concluida_em      TEXT,
  duplicado_de      TEXT REFERENCES ocorrencias (id),
  client_id         TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (status <> 'DUPLICADA' OR duplicado_de IS NOT NULL OR arquivado = 1),
  CHECK (status <> 'ENCERRADA' OR concluida_em IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_ocorrencias_client ON ocorrencias (empresa_id, client_id) WHERE client_id IS NOT NULL;
-- Uma só ocorrência em aberto por loja + produto + tipo (as repetições somam no contador).
CREATE UNIQUE INDEX IF NOT EXISTS ux_ocorrencias_aberta ON ocorrencias (loja_id, produto_id, tipo)
  WHERE arquivado = 0 AND status NOT IN ('ENCERRADA', 'DUPLICADA') AND loja_id IS NOT NULL AND produto_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_ocorrencias_estado ON ocorrencias (empresa_id, status, prioridade);
