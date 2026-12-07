import { op } from '../../nucleo/opcoes.ts';

export const TIPO_MARCA = [op('PROPRIA', 'Própria', 'verde'), op('CONCORRENTE', 'Concorrente', 'vermelho')];
export const TIPO_PRODUTO = [op('PROPRIO', 'Próprio', 'verde'), op('CONCORRENTE', 'Concorrente', 'vermelho')];
export const CURVA = [op('A', 'A', 'verde'), op('B', 'B', 'azul'), op('C', 'C', 'amarelo'), op('NAO_CLASSIFICADO', 'Não classificado')];
export const STATUS_PRODUTO = [op('ATIVO', 'Ativo', 'verde'), op('PENDENTE', 'Pendente de aprovação', 'amarelo'), op('INATIVO', 'Inativo')];
