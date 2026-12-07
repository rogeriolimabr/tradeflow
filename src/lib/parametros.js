import { notFound } from 'next/navigation';
import { recurso as definicao } from '@/nucleo/registro';

/** Lê e valida o nome do cadastro vindo da URL (404 se não existir). */
export async function recursoDaUrl(params) {
  const { recurso, id } = await params;
  const def = definicao(recurso);
  if (!def) notFound();
  return { recurso, def, id: id ? decodeURIComponent(id) : undefined };
}
