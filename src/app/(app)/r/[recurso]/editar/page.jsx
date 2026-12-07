import { Suspense } from 'react';
import { Carregando } from '@/components/comum/carregando';
import { EdicaoPorParametro } from '@/components/recurso/por-parametro';
import { recursoDaUrl } from '@/lib/parametros';

export async function generateMetadata({ params }) {
  const { def } = await recursoDaUrl(params);
  return { title: `Editar · ${def.singular}` };
}

export default async function PaginaEditar({ params }) {
  const { recurso } = await recursoDaUrl(params);
  return <Suspense fallback={<Carregando linhas={6} />}><EdicaoPorParametro recurso={recurso} /></Suspense>;
}
