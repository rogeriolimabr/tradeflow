import { redirect } from 'next/navigation';
import { rotaFicha } from '@/lib/rotas';

/** Endereço antigo (/r/<recurso>/<id>): só existe no site e leva ao novo formato. */
export default async function FichaAntiga({ params }) {
  const { recurso, id } = await params;
  redirect(rotaFicha(recurso, decodeURIComponent(id)));
}
