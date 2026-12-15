// Folgas coletivas da empresa para os roteiros (#211): lê `folgas_empresa`, a fonte única, e aplica a regra diasFolgaColetiva.
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import { diasDeFolgasEmpresa, diasFolgaColetiva } from '../roteiros.ts';

type Servicos = { registros: { filtrar(u: Usuario, r: string, f?: Record<string, string>): Registro[] } };

export function criarFolgasCampo({ registros }: Servicos) {
  /** Dias de folga coletiva (0 = domingo … 6 = sábado) da empresa de quem pede; sem folgas registadas ⇒ domingo. */
  function diasFolgaColetivaEmpresa(usuario: Usuario): { dias: number[] } {
    const folgas = registros.filtrar(usuario, 'folgas_empresa') as unknown as Record<string, unknown>[]; // tipo-unknown: registo genérico, lido só pelos campos da regra
    return { dias: diasFolgaColetiva(String(usuario.empresa_id ?? ''), null, diasDeFolgasEmpresa(folgas)) };
  }
  return { diasFolgaColetivaEmpresa };
}
