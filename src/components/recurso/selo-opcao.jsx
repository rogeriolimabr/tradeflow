import { Badge } from '@/components/ui/badge';
import { opcao } from '@/nucleo/registro';

/** Selo colorido para um valor de campo enum (cor definida no schema). */
export function SeloOpcao({ campo, valor }) {
  const o = opcao(campo, valor);
  return <Badge variant={o?.cor ?? 'cinza'}>{o?.rotulo ?? valor}</Badge>;
}
