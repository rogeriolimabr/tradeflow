import { RECURSOS } from '@/nucleo/registro';

/** Uma página por cadastro declarado pelos módulos (gerada antes, para funcionar como ficheiro estático). */
export function generateStaticParams() {
  return Object.keys(RECURSOS).map((recurso) => ({ recurso }));
}
export const dynamicParams = false;

export default function LayoutRecurso({ children }) {
  return children;
}
