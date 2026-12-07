'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Executa uma função assíncrona sempre que as dependências mudam.
 * Ignora respostas antigas se o usuário mudar de filtro antes de chegar a anterior.
 */
export function useCarregar(funcao, dependencias = []) {
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true });
  const pedido = useRef(0);
  const fn = useRef(funcao);
  fn.current = funcao;

  const recarregar = useCallback(async () => {
    const meu = ++pedido.current;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    try {
      const dados = await fn.current();
      if (meu === pedido.current) setEstado({ dados, erro: null, carregando: false });
    } catch (erro) {
      if (meu === pedido.current) setEstado((e) => ({ ...e, erro, carregando: false }));
    }
  }, []);

  useEffect(() => {
    recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);

  return { ...estado, recarregar };
}
