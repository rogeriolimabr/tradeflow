import { CartaoModulo } from './cartao-modulo';
import type { CartaoModulo as DadosCartao } from '@/nucleo/modulos-navegacao';

interface Props {
  modulos: readonly DadosCartao[];
  /** Endereço de entrada de cada módulo (a primeira tela dele no menu). */
  destino: (nome: string) => string;
  aoEscolher?: (nome: string) => void;
}

/** Grelha de cartões de módulos: 2 por linha no telemóvel, mais em ecrãs maiores. Só mostra o que recebe por props. */
export function GradeModulos({ modulos, destino, aoEscolher }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4" aria-label="Módulos">
      {modulos.map((m) => (
        <li key={m.nome} className="flex"><div className="flex w-full flex-col"><CartaoModulo modulo={m} href={destino(m.nome)} aoEscolher={aoEscolher} /></div></li>
      ))}
    </ul>
  );
}
