-- =====================================================================================
-- Módulo CAMPO (TradeFlow Campo, offline-first) · roteiros, visitas, levantamentos, fotos, ponto
--
-- Fonte única: a visita aponta para a loja (PDV), o colaborador (Organização) e os produtos
-- (Catálogo) que já existem — nada de cópias de nomes. O que vem do telemóvel sem internet traz
-- um client_id: reenviar o mesmo envio nunca cria um segundo registro.
-- Quantidades, preços e stock NUNCA são inventados: NULL = não foi medido.
-- Duplicados antigos não se apagam: ficam arquivados com duplicado_de a apontar para o original.
-- =====================================================================================

CREATE TABLE IF NOT EXISTS roteiros (
  id             TEXT PRIMARY KEY,
  empresa_id     TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id TEXT NOT NULL REFERENCES colaboradores (id),
  loja_id        TEXT NOT NULL REFERENCES lojas (id),
  dia_semana     TEXT NOT NULL CHECK (dia_semana IN ('SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM')),
  ordem          INTEGER CHECK (ordem IS NULL OR ordem >= 1),
  vigente_desde  TEXT,
  ativo          INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  observacoes    TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_roteiros_dia ON roteiros (colaborador_id, loja_id, dia_semana) WHERE arquivado = 0;

CREATE TABLE IF NOT EXISTS visitas (
  id                  TEXT PRIMARY KEY,
  empresa_id          TEXT NOT NULL REFERENCES empresas (id),
  loja_id             TEXT REFERENCES lojas (id),            -- só NULL em registros antigos sem loja reconhecida
  colaborador_id      TEXT REFERENCES colaboradores (id),
  supervisor_id       TEXT REFERENCES colaboradores (id),
  data                TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  status              TEXT NOT NULL DEFAULT 'EM_CURSO' CHECK (status IN ('EM_CURSO', 'CONCLUIDA', 'PENDENTE', 'ATRASADA')),
  modo                TEXT NOT NULL DEFAULT 'CELULAR' CHECK (modo IN ('CELULAR', 'SEM_INTERNET', 'SEM_CELULAR')),
  checkin_em          TEXT,
  checkout_em         TEXT,
  checkin_lat         REAL CHECK (checkin_lat IS NULL OR checkin_lat BETWEEN -90 AND 90),
  checkin_lng         REAL CHECK (checkin_lng IS NULL OR checkin_lng BETWEEN -180 AND 180),
  checkin_precisao_m  REAL CHECK (checkin_precisao_m IS NULL OR checkin_precisao_m >= 0),
  checkout_lat        REAL CHECK (checkout_lat IS NULL OR checkout_lat BETWEEN -90 AND 90),
  checkout_lng        REAL CHECK (checkout_lng IS NULL OR checkout_lng BETWEEN -180 AND 180),
  distancia_loja_m    REAL CHECK (distancia_loja_m IS NULL OR distancia_loja_m >= 0),  -- calculada pelo servidor
  dentro_raio         INTEGER CHECK (dentro_raio IN (0, 1)),                            -- NULL = loja sem GPS fiável
  motivo_fora_raio    TEXT,
  loja_fechada        INTEGER NOT NULL DEFAULT 0 CHECK (loja_fechada IN (0, 1)),
  motivo_loja_fechada TEXT,
  duracao_minutos     INTEGER CHECK (duracao_minutos IS NULL OR duracao_minutos >= 0),
  observacoes         TEXT,
  dispositivo_em      TEXT,                                   -- hora do telemóvel no check-in (auditoria de fraude)
  client_id           TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK ((checkin_lat IS NULL) = (checkin_lng IS NULL)),
  CHECK ((checkout_lat IS NULL) = (checkout_lng IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_visitas_client  ON visitas (empresa_id, client_id) WHERE client_id IS NOT NULL;
-- Um colaborador só tem uma visita aberta de cada vez.
CREATE UNIQUE INDEX IF NOT EXISTS ux_visitas_aberta  ON visitas (colaborador_id) WHERE status = 'EM_CURSO' AND arquivado = 0 AND colaborador_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_visitas_data        ON visitas (empresa_id, data);
CREATE INDEX IF NOT EXISTS ix_visitas_colaborador ON visitas (colaborador_id, data);
CREATE INDEX IF NOT EXISTS ix_visitas_loja        ON visitas (loja_id, data);

CREATE TABLE IF NOT EXISTS levantamentos (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  visita_id         TEXT REFERENCES visitas (id),           -- NULL só em registros antigos cuja visita se perdeu
  loja_id           TEXT REFERENCES lojas (id),
  colaborador_id    TEXT REFERENCES colaboradores (id),
  data              TEXT CHECK (data IS NULL OR data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  produto_id        TEXT REFERENCES produtos (id),
  produto_descricao TEXT,                                   -- como foi lido/escrito, quando não há produto ligado
  ean_lido          TEXT,
  situacao          TEXT NOT NULL CHECK (situacao IN ('ABASTECIDO', 'RUPTURA_TOTAL', 'RUPTURA_PARCIAL', 'BAIXO', 'VENCIMENTO', 'PROXIMO_VENCIMENTO', 'VENCIDO', 'OFF')),
  situacao_anterior TEXT,
  estoque_qtd       REAL CHECK (estoque_qtd IS NULL OR estoque_qtd >= 0),   -- NULL = não contado
  frentes           INTEGER CHECK (frentes IS NULL OR frentes >= 0),
  preco_kz          REAL CHECK (preco_kz IS NULL OR preco_kz >= 0),         -- NULL = preço não visto
  validade          TEXT,
  fora_sortido      INTEGER CHECK (fora_sortido IN (0, 1)),
  duplicado_de      TEXT REFERENCES levantamentos (id),
  client_id         TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (produto_id IS NOT NULL OR produto_descricao IS NOT NULL),
  CHECK (duplicado_de IS NULL OR (arquivado = 1 AND duplicado_de <> id))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_levantamentos_client  ON levantamentos (empresa_id, client_id) WHERE client_id IS NOT NULL;
-- O mesmo produto só é levantado uma vez por visita.
CREATE UNIQUE INDEX IF NOT EXISTS ux_levantamentos_produto ON levantamentos (visita_id, produto_id) WHERE arquivado = 0 AND visita_id IS NOT NULL AND produto_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_levantamentos_visita  ON levantamentos (visita_id);
CREATE INDEX IF NOT EXISTS ix_levantamentos_produto ON levantamentos (produto_id, data);

CREATE TABLE IF NOT EXISTS fotos_visita (
  id                      TEXT PRIMARY KEY,
  empresa_id              TEXT NOT NULL REFERENCES empresas (id),
  visita_id               TEXT REFERENCES visitas (id),
  loja_id                 TEXT REFERENCES lojas (id),
  colaborador_id          TEXT REFERENCES colaboradores (id),
  tipo                    TEXT NOT NULL CHECK (tipo IN ('FACHADA', 'ANTES', 'DEPOIS', 'PONTO_EXTRA', 'CONCORRENTE', 'PROVA', 'ANEXO')),
  arquivo_tipo            TEXT NOT NULL DEFAULT 'IMAGEM' CHECK (arquivo_tipo IN ('IMAGEM', 'VIDEO', 'AUDIO', 'DOCUMENTO')),
  arquivo                 TEXT,                              -- ficheiro guardado no TradeFlow (data/fotos/...)
  url_origem              TEXT,                              -- endereço no sistema antigo (Base44)
  tirada_em               TEXT,
  latitude                REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude               REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  classificacao_exposicao TEXT CHECK (classificacao_exposicao IN ('PONTO_EXTRA', 'PRATELEIRA_PAGA', 'ILHA', 'CABECEIRA', 'MATERIAL_POP', 'OUTRO')),
  estado_exposicao        TEXT CHECK (estado_exposicao IN ('A_CONFIRMAR', 'CONFIRMADO', 'RECLASSIFICADO')),
  descricao               TEXT,
  client_id               TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (arquivo IS NOT NULL OR url_origem IS NOT NULL),
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_fotos_client  ON fotos_visita (empresa_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_fotos_origem  ON fotos_visita (visita_id, url_origem) WHERE url_origem IS NOT NULL AND visita_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_fotos_visita ON fotos_visita (visita_id);

CREATE TABLE IF NOT EXISTS ponto (
  id                TEXT PRIMARY KEY,
  empresa_id        TEXT NOT NULL REFERENCES empresas (id),
  colaborador_id    TEXT NOT NULL REFERENCES colaboradores (id),
  loja_id           TEXT REFERENCES lojas (id),
  data              TEXT NOT NULL CHECK (data GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  tipo              TEXT NOT NULL CHECK (tipo IN ('NORMAL', 'FALTA', 'ATESTADO', 'FERIAS', 'FERIADO', 'FOLGA', 'MEIO_PERIODO')),
  situacao          TEXT NOT NULL CHECK (situacao IN ('EM_ABERTO', 'REGISTADO', 'FECHADO', 'AUTOMATICO', 'DUPLICADA', 'INVALIDADA')),
  origem            TEXT NOT NULL CHECK (origem IN ('APP', 'MANUAL', 'AUTOMATICO')),
  entrada_em        TEXT,
  saida_em          TEXT,
  horas_trabalhadas REAL CHECK (horas_trabalhadas IS NULL OR horas_trabalhadas >= 0),
  latitude          REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude         REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  foto_entrada      TEXT,
  foto_saida        TEXT,
  anulado           INTEGER NOT NULL DEFAULT 0 CHECK (anulado IN (0, 1)),
  motivo_anulacao   TEXT,
  observacoes       TEXT,
  duplicado_de      TEXT REFERENCES ponto (id),
  client_id         TEXT,
  versao INTEGER NOT NULL DEFAULT 1, arquivado INTEGER NOT NULL DEFAULT 0 CHECK (arquivado IN (0, 1)),
  criado_em TEXT NOT NULL, criado_por TEXT, atualizado_em TEXT NOT NULL, atualizado_por TEXT,
  CHECK (anulado = 0 OR motivo_anulacao IS NOT NULL),
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (duplicado_de IS NULL OR (arquivado = 1 AND duplicado_de <> id))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_ponto_client ON ponto (empresa_id, client_id) WHERE client_id IS NOT NULL;
-- Um único registo de ponto válido por colaborador e dia.
CREATE UNIQUE INDEX IF NOT EXISTS ux_ponto_dia    ON ponto (colaborador_id, data) WHERE arquivado = 0 AND anulado = 0 AND situacao NOT IN ('DUPLICADA', 'INVALIDADA');
CREATE INDEX IF NOT EXISTS ix_ponto_data ON ponto (empresa_id, data);
