// Ajudantes para declarar opções de campos enum nos módulos.
import type { Cor, Opcao } from './tipos.ts';

export const op = (valor: string, rotulo: string, cor: Cor = 'cinza'): Opcao => ({ valor, rotulo, cor });

/** Cores aceites nos selos: verde, azul, amarelo, vermelho, roxo, cinza. */
export const CORES: readonly Cor[] = ['verde', 'azul', 'amarelo', 'vermelho', 'roxo', 'cinza'];

export const ACOES_CRUD: readonly string[] = ['ler', 'criar', 'editar', 'arquivar'];
export const SO_LEITURA: readonly string[] = ['ler'];
