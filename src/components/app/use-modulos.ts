'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSessao } from '@/components/app/sessao';
import { useNavegacao } from '@/components/app/use-navegacao';
import { MODULOS } from '@/modulos/index.js';
import { pode } from '@/nucleo/permissoes';
import { destinoDoModuloUnico, gruposDoModulo, menuDoModulo, moduloAtivo, moduloDoCaminho, modulosVisiveis } from '@/nucleo/modulos-navegacao';

const CHAVE = 'tradeflow.modulo';
// Só um conforto por aparelho: pode falhar (modo privado, dados bloqueados) e a interface funciona igual sem ele.
const lerUltimo = (): string | null => { try { return window.localStorage.getItem(CHAVE); } catch { return null; } };
const guardarUltimo = (nome: string): void => { try { window.localStorage.setItem(CHAVE, nome); } catch { /* sem armazenamento: não se lembra */ } };

/**
 * Módulos que o utilizador atual pode abrir (por `pode()`), a entrada de cada um, o destino direto quando só há um,
 * o módulo ativo (o do endereço; senão o último usado) e o menu dele.
 */
export function useModulos() {
  const { usuario } = useSessao();
  const { grupos } = useNavegacao();
  const caminho = usePathname();
  const [ultimo, setUltimo] = useState<string | null>(null);
  useEffect(() => { setUltimo(lerUltimo()); }, []);
  const visiveis = useMemo(() => modulosVisiveis(usuario, MODULOS, pode), [usuario]);
  const doCaminho = moduloDoCaminho(caminho, MODULOS);
  useEffect(() => {
    if (doCaminho && visiveis.some((v) => v.nome === doCaminho)) { guardarUltimo(doCaminho); setUltimo(doCaminho); }
  }, [doCaminho, visiveis]);
  return useMemo(() => {
    const entrada = (nome: string): string => gruposDoModulo(grupos, nome, MODULOS)[0]?.itens[0]?.href ?? '/';
    const ativoNome = moduloAtivo(visiveis, { caminho, ultimo }, MODULOS);
    return {
      visiveis,
      entrada,
      destinoUnico: destinoDoModuloUnico(visiveis, grupos, MODULOS),
      ativo: visiveis.find((v) => v.nome === ativoNome) ?? null,
      menuAtivo: ativoNome ? menuDoModulo(grupos, ativoNome, MODULOS) : null,
    };
  }, [visiveis, grupos, caminho, ultimo]);
}
