'use client';

import { useMemo } from 'react';
import { useSessao } from '@/components/app/sessao';
import { navegacaoDoPerfil } from '@/modulos/acesso/navegacao';
import { RECURSOS, MENU } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';

/** Navegação do usuário atual (perfil, início, atalhos do fundo e grupos do menu). */
export function useNavegacao() {
  const { usuario, empresaAtiva } = useSessao();
  return useMemo(() => navegacaoDoPerfil(usuario, { pode, menu: MENU, recursos: RECURSOS, empresaAtiva }), [usuario, empresaAtiva]);
}
