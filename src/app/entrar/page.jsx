import { Suspense } from 'react';
import { FormularioEntrar } from '@/components/app/formulario-entrar';

export const metadata = { title: 'Entrar' };

export default function PaginaEntrar() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <Suspense><FormularioEntrar /></Suspense>
    </main>
  );
}
