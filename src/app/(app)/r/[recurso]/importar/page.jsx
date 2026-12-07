import { ImportadorRecurso } from '@/components/recurso/importador-recurso';
import { recursoDaUrl } from '@/lib/parametros';

export async function generateMetadata({ params }) {
  const { def } = await recursoDaUrl(params);
  return { title: `Importar · ${def.rotulo}` };
}

export default async function PaginaImportar({ params }) {
  const { recurso } = await recursoDaUrl(params);
  return <ImportadorRecurso recurso={recurso} />;
}
