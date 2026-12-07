import { op } from '../../nucleo/opcoes.ts';

export const TIPOS_LOJA = [
  op('SUPERMERCADO', 'Supermercado', 'azul'), op('HIPERMERCADO', 'Hipermercado', 'roxo'), op('MINIMERCADO', 'Minimercado', 'verde'),
  op('CASH_CARRY', 'Cash & Carry', 'amarelo'), op('QUIOSQUE', 'Quiosque'), op('FARMACIA', 'Farmácia', 'verde'),
  op('POSTO_COMBUSTIVEL', 'Posto de combustível'), op('LOJA_ESPECIALIZADA', 'Loja especializada'), op('OUTRO', 'Outro'),
];
export const STATUS_LOJA = [
  op('ATIVA', 'Ativa', 'verde'), op('EM_RISCO', 'Em risco', 'amarelo'), op('SEM_PRODUTO', 'Sem produto', 'vermelho'),
  op('SUSPENSA', 'Suspensa'), op('INATIVA', 'Inativa'),
];
export const CLASSIFICACAO = [op('A_LIDER', 'A · Líder', 'verde'), op('B_FORTE', 'B · Forte', 'azul'), op('C_MEDIA', 'C · Média', 'amarelo'), op('D_FRACA', 'D · Fraca', 'vermelho')];

/** Coordenada genérica do centro de Luanda usada como "placeholder" no sistema antigo. */
export const COORDENADA_GENERICA = { latitude: -8.8147, longitude: 13.2308 };
