'use client';

import { useSearchParams } from 'next/navigation';
import { FileQuestion } from 'lucide-react';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { FichaRecurso } from './ficha-recurso';
import { FormularioRecurso } from './formulario-recurso';

/** Lê o registo do endereço (?id=…): o mesmo ecrã serve o site e a app nativa (decisão D6). */
function useIdDoEndereco() {
  return useSearchParams().get('id') || null;
}

const SemId = () => <EstadoVazio icone={FileQuestion} titulo="Registo não indicado" texto="Abra o registo a partir da lista." />;

export function FichaPorParametro({ recurso }) {
  const id = useIdDoEndereco();
  return id ? <FichaRecurso key={id} recurso={recurso} id={id} /> : <SemId />;
}

export function EdicaoPorParametro({ recurso }) {
  const id = useIdDoEndereco();
  return id ? <FormularioRecurso key={id} recurso={recurso} id={id} /> : <SemId />;
}
