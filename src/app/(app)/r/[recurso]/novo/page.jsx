import { FormularioRecurso } from '@/components/recurso/formulario-recurso';
import { recursoDaUrl } from '@/lib/parametros';

export async function generateMetadata({ params }) {
  const { def } = await recursoDaUrl(params);
  return { title: `Novo · ${def.singular}` };
}

export default async function PaginaNovo({ params }) {
  const { recurso } = await recursoDaUrl(params);
  return <FormularioRecurso recurso={recurso} />;
}
