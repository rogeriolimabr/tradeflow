-- =====================================================================================
-- Módulo ORGANIZAÇÃO · suporte e dificuldades (T27): réplica de SupportTicket / DificuldadeUsuario do Base44.
-- Quem pediu e a data vêm do servidor; resolução carimbada pelo servidor.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS pedidos_suporte (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  usuario_id TEXT, usuario_nome TEXT, tela_origem TEXT, erro_mensagem TEXT,
  mensagem TEXT NOT NULL, descricao TEXT, print_url TEXT,
  urgencia TEXT NOT NULL DEFAULT 'MEDIA' CHECK (urgencia IN ('CRITICA','ALTA','MEDIA','BAIXA')),
  acao_recomendada TEXT,
  status TEXT NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','em_analise','resolvido','fechado')),
  resolvido_por TEXT, resolvido_em TEXT, tempo_resolucao_horas INTEGER CHECK (tempo_resolucao_horas IS NULL OR tempo_resolucao_horas >= 0),
  observacao_interna TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE TABLE IF NOT EXISTS dificuldades_usuario (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  titulo TEXT NOT NULL, descricao TEXT, foto_url TEXT, texto_usuario TEXT, audio_url TEXT, transcricao_audio TEXT,
  analise_ia TEXT, solucao_sugerida TEXT,
  modulo TEXT NOT NULL DEFAULT 'OUTRO' CHECK (modulo IN ('CHECK_DIARIO','MISSAO_DIARIA','ROTEIRO','PORTAL_CLIENTE','ACESSO_CONTA','IMPORTACAO','PAGAMENTO','OUTRO')),
  user_id TEXT, user_nome TEXT, user_email TEXT, user_telefone TEXT,
  status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE','EM_ANALISE','RESOLVIDO','IGNORADO')),
  prioridade TEXT NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('BAIXA','MEDIA','ALTA','CRITICA')),
  resolvido_em TEXT, observacao TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
