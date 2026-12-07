'use client';

import { SeletorSimples } from '@/components/comum/seletor-simples';
import { useSessao } from '@/components/app/sessao';

/** Escolha de empresa (só faz sentido para o administrador). */
export function SeletorEmpresa({ valor, aoMudar, rotuloVazio, id, invalido, className }) {
  const { empresas } = useSessao();
  return (
    <SeletorSimples
      id={id}
      className={className}
      valor={valor}
      aoMudar={aoMudar}
      invalido={invalido}
      rotuloVazio={rotuloVazio}
      rotuloAcessivel="Empresa"
      placeholder="Escolher empresa…"
      opcoes={empresas.map((e) => ({ valor: e.id, rotulo: e.titulo }))}
    />
  );
}
