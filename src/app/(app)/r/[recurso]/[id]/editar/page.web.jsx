import { redirect } from 'next/navigation';
import { rotaEditar } from '@/lib/rotas';

/** Endereço antigo (/r/<recurso>/<id>/editar): só existe no site e leva ao novo formato. */
export default async function EdicaoAntiga({ params }) {
  const { recurso, id } = await params;
  redirect(rotaEditar(recurso, decodeURIComponent(id)));
}
