// API pública do módulo Organização usada por outros módulos.
import { op } from '../../nucleo/opcoes.ts';

export const FUNCOES = [
  op('PROMOTOR', 'Promotor(a)', 'azul'),
  op('REPOSITOR', 'Repositor(a)', 'verde'),
  op('SUPERVISOR', 'Supervisor(a)', 'roxo'),
  op('COORDENADOR', 'Coordenador(a)', 'amarelo'),
  op('GERENTE', 'Gerente', 'vermelho'),
  op('MOTORISTA', 'Motorista', 'cinza'),
  op('VENDEDOR', 'Vendedor(a)', 'azul'),
  op('OUTRO', 'Outro', 'cinza'),
];
/** Funções que podem chefiar (supervisor de loja, equipe ou colaborador). */
export const FUNCOES_CHEFIA = ['SUPERVISOR', 'COORDENADOR', 'GERENTE'];
/** Funções de execução no PDV. */
export const FUNCOES_CAMPO = ['PROMOTOR', 'REPOSITOR'];
export const ATIVO_INATIVO = [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza')];
