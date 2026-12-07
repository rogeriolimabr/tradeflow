import { Suspense } from 'react';
import { ListaRecurso } from '@/components/recurso/lista-recurso';
import { Carregando } from '@/components/comum/carregando';
import { recursoDaUrl } from '@/lib/parametros';

export async function generateMetadata({ params }) {
  const { def } = await recursoDaUrl(params);
  return { title: def.rotulo };
}

export default async function PaginaLista({ params }) {
  const { recurso } = await recursoDaUrl(params);
  return <Suspense fallback={<Carregando linhas={8} />}><ListaRecurso recurso={recurso} /></Suspense>;
}
