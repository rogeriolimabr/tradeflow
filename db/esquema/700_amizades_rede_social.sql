-- Módulo ORGANIZAÇÃO · T32d: amizades da rede social (AmizadeRedeSocial do Base44), um registo por par, só dentro da empresa.
CREATE TABLE IF NOT EXISTS amizades_rede_social (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  par_chave TEXT NOT NULL, solicitante_id TEXT NOT NULL, solicitante_nome TEXT,
  destinatario_id TEXT NOT NULL, destinatario_nome TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','ACEITE','RECUSADA','CANCELADA','BLOQUEADA')),
  mensagem TEXT, origem TEXT NOT NULL DEFAULT 'BUSCA' CHECK (origem IN ('BUSCA','SUGESTAO','PERFIL')),
  respondida_em TEXT, respondida_por TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_amizades_rede_social ON amizades_rede_social (empresa_id, par_chave);
CREATE INDEX IF NOT EXISTS ix_amizades_destinatario ON amizades_rede_social (destinatario_id, status);
