// API pública do módulo KubuKa (distribuição: frota, stock e entregas).
import { op } from '../../nucleo/opcoes.ts';

export const TIPO_VIATURA = [op('LIGEIRO', 'Ligeiro'), op('PICK_UP', 'Pick-up'), op('CAMIAO', 'Camião'), op('PESADO', 'Pesado'), op('MOTO', 'Moto')];
export const ESTADO_VIATURA = [
  op('OPERACIONAL', 'Operacional', 'verde'), op('EM_ROTA', 'Em rota', 'azul'), op('EM_MANUTENCAO', 'Em manutenção', 'amarelo'),
  op('PARADO', 'Parado', 'cinza'), op('OFFLINE', 'Sem sinal', 'vermelho'),
];
export const DISPONIBILIDADE = [
  op('DISPONIVEL', 'Disponível', 'verde'), op('EM_ROTA', 'Em rota', 'azul'), op('EM_DESCANSO', 'Em descanso', 'cinza'),
  op('FERIAS', 'Férias', 'cinza'), op('AFASTADO', 'Afastado', 'amarelo'), op('SUSPENSO', 'Suspenso', 'vermelho'),
];
export const TIPO_LOCAL = [op('ARMAZEM', 'Armazém', 'azul'), op('VIATURA', 'Viatura', 'verde')];
export const TIPO_MOVIMENTO = [
  op('SALDO_ABERTURA', 'Contagem de abertura', 'roxo'), op('ENTRADA', 'Entrada', 'verde'), op('SAIDA_VENDA', 'Saída por venda', 'azul'),
  op('DEVOLUCAO', 'Devolução', 'amarelo'), op('TRANSFERENCIA_ENTRADA', 'Transferência (entrada)', 'verde'),
  op('TRANSFERENCIA_SAIDA', 'Transferência (saída)', 'azul'), op('AJUSTE_POSITIVO', 'Ajuste +', 'verde'),
  op('AJUSTE_NEGATIVO', 'Ajuste −', 'vermelho'), op('PERDA', 'Perda / quebra', 'vermelho'),
  op('RESERVA', 'Reserva (pedido aprovado)', 'amarelo'), op('RESERVA_LIBERACAO', 'Reserva libertada', 'cinza'),
];
/** Movimentos que uma pessoa regista à mão; vendas, devoluções e transferências vêm dos fluxos. */
export const MOVIMENTOS_MANUAIS = ['SALDO_ABERTURA', 'ENTRADA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA'];
export const MOVIMENTOS_COM_MOTIVO = ['AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'PERDA'];
export const STATUS_ENTREGA = [
  op('PLANEADA', 'Planeada', 'cinza'), op('EM_ROTA', 'Em rota', 'azul'), op('ENTREGUE', 'Entregue', 'verde'),
  op('PARCIAL', 'Parcial', 'amarelo'), op('RECUSADA', 'Recusada', 'vermelho'), op('CANCELADA', 'Cancelada', 'cinza'),
];
