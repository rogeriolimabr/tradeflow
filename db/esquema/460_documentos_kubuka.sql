-- KUBUKA · documentos da viatura (T64a): réplica de Documento do Base44 (tipo, validade obrigatória, estado).
CREATE TABLE IF NOT EXISTS kubuka_documentos (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  viatura_id TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('LIVRETE','SEGURO','INSPECAO','LICENCA_CIRCULACAO','TAXA_CIRCULACAO','ATESTADO_MEDICO','CARTA_CONDUCAO','OUTRO')),
  numero TEXT, emissor TEXT, data_emissao TEXT, data_validade TEXT NOT NULL, nota TEXT,
  estado TEXT NOT NULL DEFAULT 'VALIDO' CHECK (estado IN ('VALIDO','A_EXPIRAR','VENCIDO','ARQUIVADO')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE INDEX IF NOT EXISTS ix_kubuka_documentos_viatura ON kubuka_documentos (viatura_id);
