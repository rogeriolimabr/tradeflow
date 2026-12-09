'use client';

import { useMemo } from 'react';
import { useSessao } from '@/components/app/sessao';
import { useNavegacao } from '@/components/app/use-navegacao';
import { MODULOS } from '@/modulos/index.js';
import { pode } from '@/nucleo/permissoes';
import { destinoDoModuloUnico, gruposDoModulo, modulosVisiveis } from '@/nucleo/modulos-navegacao';

/** Módulos que o utilizador atual pode abrir (por `pode()`), com o endereço de entrada de cada um e o destino direto se só houver um. */
export function useModulos() {
  const { usuario } = useSessao();
  const { grupos } = useNavegacao();
  return useMemo(() => {
    const visiveis = modulosVisiveis(usuario, MODULOS, pode);
    const entrada = (nome: string): string => gruposDoModulo(grupos, nome, MODULOS)[0]?.itens[0]?.href ?? '/';
    return { visiveis, entrada, destinoUnico: destinoDoModuloUnico(visiveis, grupos, MODULOS) };
  }, [usuario, grupos]);
}
