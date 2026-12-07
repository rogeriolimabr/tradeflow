// API pública do módulo Campo (opções usadas pelos recursos, pela interface do promotor e por outros módulos).
import { op } from '../../nucleo/opcoes.ts';

/** Capacidade de ver o trabalho de toda a equipa (sem ela, cada um vê só o que é seu). */
export const VER_EQUIPA = 'ver_equipa';

export const DIAS_SEMANA = [
  op('SEG', 'Segunda', 'azul'), op('TER', 'Terça', 'azul'), op('QUA', 'Quarta', 'azul'), op('QUI', 'Quinta', 'azul'),
  op('SEX', 'Sexta', 'azul'), op('SAB', 'Sábado', 'roxo'), op('DOM', 'Domingo', 'roxo'),
];
/** getDay() do JavaScript (0 = domingo) → código do dia. */
export const DIA_POR_INDICE = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];

export const STATUS_VISITA = [
  op('EM_CURSO', 'Em curso', 'azul'),
  op('CONCLUIDA', 'Concluída', 'verde'),
  op('PENDENTE', 'Sem check-out', 'amarelo'),
  op('ATRASADA', 'Atrasada', 'vermelho'),
];

export const MODO_VISITA = [
  op('CELULAR', 'Pelo telemóvel', 'verde'),
  op('SEM_INTERNET', 'Sem internet (enviada depois)', 'amarelo'),
  op('SEM_CELULAR', 'Sem telemóvel (registada pelo supervisor)', 'cinza'),
];

export const SITUACAO_PRODUTO = [
  op('ABASTECIDO', 'Abastecido', 'verde'),
  op('BAIXO', 'Stock baixo', 'amarelo'),
  op('RUPTURA_PARCIAL', 'Ruptura parcial', 'amarelo'),
  op('RUPTURA_TOTAL', 'Ruptura total', 'vermelho'),
  op('PROXIMO_VENCIMENTO', 'Perto de vencer', 'amarelo'),
  op('VENCIMENTO', 'Vence hoje', 'vermelho'),
  op('VENCIDO', 'Vencido', 'vermelho'),
  op('OFF', 'Fora de linha', 'cinza'),
];
/** Situações que contam como ruptura nos indicadores. */
export const SITUACOES_RUPTURA = ['RUPTURA_TOTAL', 'RUPTURA_PARCIAL'];

export const TIPO_FOTO = [
  op('FACHADA', 'Fachada', 'azul'),
  op('ANTES', 'Antes', 'cinza'),
  op('DEPOIS', 'Depois', 'verde'),
  op('PONTO_EXTRA', 'Ponto extra', 'roxo'),
  op('CONCORRENTE', 'Concorrente', 'vermelho'),
  op('PROVA', 'Prova de execução', 'amarelo'),
  op('ANEXO', 'Anexo', 'cinza'),
];
/** Fotos pedidas em cada visita, pela ordem em que o promotor as tira. */
export const FOTOS_DA_VISITA = ['FACHADA', 'ANTES', 'DEPOIS', 'PONTO_EXTRA', 'CONCORRENTE', 'PROVA'];

export const ARQUIVO_TIPO = [op('IMAGEM', 'Imagem'), op('VIDEO', 'Vídeo'), op('AUDIO', 'Áudio'), op('DOCUMENTO', 'Documento')];

export const CLASSIFICACAO_EXPOSICAO = [
  op('PONTO_EXTRA', 'Ponto extra'), op('PRATELEIRA_PAGA', 'Prateleira paga'), op('ILHA', 'Ilha'),
  op('CABECEIRA', 'Cabeceira'), op('MATERIAL_POP', 'Material POP'), op('OUTRO', 'Outro'),
];
export const ESTADO_EXPOSICAO = [
  op('A_CONFIRMAR', 'A confirmar', 'amarelo'), op('CONFIRMADO', 'Confirmado', 'verde'), op('RECLASSIFICADO', 'Reclassificado', 'azul'),
];

export const TIPO_PONTO = [
  op('NORMAL', 'Trabalho', 'verde'), op('FALTA', 'Falta', 'vermelho'), op('ATESTADO', 'Atestado', 'amarelo'),
  op('FERIAS', 'Férias', 'azul'), op('FERIADO', 'Feriado', 'azul'), op('FOLGA', 'Folga', 'cinza'), op('MEIO_PERIODO', 'Meio período', 'amarelo'),
];
export const SITUACAO_PONTO = [
  op('EM_ABERTO', 'Em aberto', 'azul'), op('REGISTADO', 'Registado', 'cinza'), op('FECHADO', 'Fechado', 'verde'),
  op('AUTOMATICO', 'Automático', 'cinza'), op('DUPLICADA', 'Duplicada', 'vermelho'), op('INVALIDADA', 'Invalidada', 'vermelho'),
];
export const ORIGEM_PONTO = [op('APP', 'Aplicação', 'verde'), op('MANUAL', 'Manual', 'amarelo'), op('AUTOMATICO', 'Automático', 'cinza')];

export const TIPO_OCORRENCIA = [
  op('RUPTURA', 'Ruptura', 'vermelho'), op('VALIDADE', 'Validade', 'amarelo'), op('STOCK', 'Stock', 'amarelo'), op('PRECO', 'Preço', 'azul'),
  op('ATRASO', 'Atraso', 'cinza'), op('MATERIAL_POP', 'Material POP', 'roxo'), op('PROBLEMA_LOJA', 'Problema na loja', 'cinza'), op('OUTRO', 'Outro', 'cinza'),
];
export const PRIORIDADE = [
  op('BAIXA', 'Baixa', 'cinza'), op('MEDIA', 'Média', 'azul'), op('ALTA', 'Alta', 'amarelo'), op('URGENTE', 'Urgente', 'vermelho'), op('CRITICA', 'Crítica', 'vermelho'),
];
export const STATUS_OCORRENCIA = [
  op('ABERTA', 'Aberta', 'vermelho'), op('ATRIBUIDA', 'Atribuída', 'amarelo'), op('EM_TRATAMENTO', 'Em tratamento', 'azul'),
  op('EVIDENCIA_ENVIADA', 'Evidência enviada', 'roxo'), op('EM_VALIDACAO', 'Em validação', 'roxo'), op('CORRECAO_SOLICITADA', 'Correção pedida', 'amarelo'),
  op('ENCERRADA', 'Encerrada', 'verde'), op('DUPLICADA', 'Duplicada', 'cinza'),
];
/** Estados que o promotor (quem resolve no terreno) pode dar; os outros são do supervisor. */
export const STATUS_DO_PROMOTOR = ['EM_TRATAMENTO', 'EVIDENCIA_ENVIADA'];
export const STATUS_FECHADOS = ['ENCERRADA', 'DUPLICADA'];
/** Situação do levantamento → ocorrência gerada automaticamente. */
export const OCORRENCIA_DO_LEVANTAMENTO = { RUPTURA_TOTAL: 'RUPTURA', RUPTURA_PARCIAL: 'RUPTURA', VENCIDO: 'VALIDADE', VENCIMENTO: 'VALIDADE', PROXIMO_VENCIMENTO: 'VALIDADE' };
