-- =====================================================================================
-- Módulo ORGANIZAÇÃO · ficha de cadastro (RH) e crachá (T23): réplica de FichaCadastro do Base44.
-- Matrícula TF-AAAA-NNNNN gerada pelo servidor (única); estado calculado; valores em Kz inteiros.
-- =====================================================================================
CREATE TABLE IF NOT EXISTS fichas_cadastro (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL REFERENCES empresas (id),
  matricula TEXT NOT NULL, user_id TEXT, cliente_id TEXT REFERENCES empresas (id), cliente_nome TEXT,
  nome_completo TEXT NOT NULL, foto_3x4_url TEXT,
  data_nascimento TEXT, naturalidade TEXT, nacionalidade TEXT NOT NULL DEFAULT 'Angolana',
  sexo TEXT CHECK (sexo IS NULL OR sexo IN ('M','F','OUTRO')),
  estado_civil TEXT CHECK (estado_civil IS NULL OR estado_civil IN ('SOLTEIRO','CASADO','DIVORCIADO','VIUVO','UNIAO_FACTO')),
  bi_numero TEXT, bi_data_emissao TEXT, bi_data_validade TEXT, bi_arquivo_url TEXT, nif TEXT, niss TEXT,
  morada TEXT, provincia TEXT DEFAULT 'Luanda', municipio TEXT, bairro TEXT,
  telefone TEXT, telefone_alternativo TEXT, email TEXT,
  contacto_emergencia_nome TEXT, contacto_emergencia_telefone TEXT, contacto_emergencia_parentesco TEXT,
  nome_pai TEXT, nome_mae TEXT,
  grau_academico TEXT CHECK (grau_academico IS NULL OR grau_academico IN ('SEM_ESCOLARIDADE','ENSINO_PRIMARIO','ENSINO_SECUNDARIO','ENSINO_MEDIO','ENSINO_SUPERIOR','LICENCIATURA','MESTRADO','DOUTORAMENTO')),
  habilitacao_arquivo_url TEXT, profissao TEXT,
  funcao TEXT NOT NULL DEFAULT 'PROMOTOR' CHECK (funcao IN ('GERENTE','SUPERVISOR','PROMOTOR','REPOSITOR','CHEFE_SESSAO','OUTRO')),
  funcao_personalizada TEXT, data_admissao TEXT,
  tipo_contrato TEXT NOT NULL DEFAULT 'INDETERMINADO' CHECK (tipo_contrato IN ('INDETERMINADO','TERMO_CERTO','ESTAGIO','SAZONAL','PRESTACAO_SERVICOS','OUTRO')),
  contrato_arquivo_url TEXT, duracao_contrato_meses INTEGER CHECK (duracao_contrato_meses IS NULL OR duracao_contrato_meses >= 0), data_fim_contrato TEXT,
  salario_base_kz INTEGER CHECK (salario_base_kz IS NULL OR salario_base_kz >= 0),
  subsidio_alimentacao_kz INTEGER NOT NULL DEFAULT 0 CHECK (subsidio_alimentacao_kz >= 0),
  subsidio_transporte_kz INTEGER NOT NULL DEFAULT 0 CHECK (subsidio_transporte_kz >= 0),
  iban TEXT, banco TEXT, numero_dependentes INTEGER NOT NULL DEFAULT 0 CHECK (numero_dependentes >= 0),
  registo_criminal_url TEXT, atestado_medico_admissao_url TEXT,
  ponto_digital_ativo INTEGER NOT NULL DEFAULT 1 CHECK (ponto_digital_ativo IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'PENDENTE_FOTO' CHECK (status IN ('PENDENTE_FOTO','COMPLETO','INCOMPLETO')),
  observacao TEXT,
  tamanho_uniforme TEXT CHECK (tamanho_uniforme IS NULL OR tamanho_uniforme IN ('XS','S','M','L','XL','XXL')),
  disponibilidade TEXT CHECK (disponibilidade IS NULL OR disponibilidade IN ('TEMPO_INTEGRAL','MEIO_PERIODO','FIM_SEMANA','ROTATIVO')),
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_fichas_matricula ON fichas_cadastro (matricula);
CREATE UNIQUE INDEX IF NOT EXISTS ux_fichas_user ON fichas_cadastro (user_id) WHERE arquivado = 0 AND user_id IS NOT NULL;
