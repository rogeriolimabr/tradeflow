import { Suspense } from 'react';
import { Carregando } from '@/components/comum/carregando';
import { FichaPorParametro } from '@/components/recurso/por-parametro';
import { recursoDaUrl } from '@/lib/parametros';

export async function generateMetadata({ params }) {
  const { def } = await recursoDaUrl(params);
  return { title: def.singular };
}

export default async function PaginaFicha({ params }) {
  const { recurso } = await recursoDaUrl(params);
  return <Suspense fallback={<Carregando linhas={6} />}><FichaPorParametro recurso={recurso} /></Suspense>;
}
