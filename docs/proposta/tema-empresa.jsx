'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { recursos } from '@/lib/api';
import { temaDaEmpresa } from '@/modulos/organizacao/aparencia';
import { useSessao } from '@/components/app/sessao';

const ContextoTema = createContext(null);
const CHAVE_MODO = 'tf_tema';

/** Aplica um tema no <html>: cor principal (e o texto legível sobre ela), cor de apoio, estilo e modo. */
export function aplicarTema(tema, { respeitarEscolhaDoUsuario = true } = {}) {
  const raiz = document.documentElement;
  raiz.style.setProperty('--primary', tema.cor);
  raiz.style.setProperty('--primary-foreground', tema.corTexto);
  if (tema.corSecundaria) raiz.style.setProperty('--apoio', tema.corSecundaria);
  else raiz.style.removeProperty('--apoio');
  raiz.dataset.estilo = tema.estilo;
  let escolha = null;
  try { escolha = respeitarEscolhaDoUsuario ? localStorage.getItem(CHAVE_MODO) : null; } catch { /* ignora */ }
  const escuro = escolha ? escolha === 'escuro'
    : tema.modo === 'AUTOMATICO' ? window.matchMedia('(prefers-color-scheme: dark)').matches : tema.modo === 'ESCURO';
  raiz.classList.toggle('dark', escuro);
}

/**
 * Tema da empresa ativa: a do usuário, ou a escolhida pelo administrador no seletor.
 * `previsualizar(tema)` mostra um tema sem gravar (Configurações › Aparência); `null` volta ao gravado.
 */
export function ProvedorTema({ children }) {
  const { usuario, admin, empresaAtiva } = useSessao();
  const [doAdmin, setDoAdmin] = useState(null);
  const [previa, setPrevia] = useState(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!admin || !empresaAtiva) { setDoAdmin(null); return; }
    let vivo = true;
    recursos.obter('empresas', empresaAtiva).then((e) => vivo && setDoAdmin(temaDaEmpresa(e.registro ?? e))).catch(() => vivo && setDoAdmin(null));
    return () => { vivo = false; };
  }, [admin, empresaAtiva, versao]);

  const gravado = useMemo(() => (admin ? doAdmin ?? temaDaEmpresa(null) : usuario?.empresa?.tema ?? temaDaEmpresa(null)), [admin, doAdmin, usuario]);
  const tema = previa ?? gravado;

  useEffect(() => { aplicarTema(tema); }, [tema]);

  const valor = useMemo(() => ({ tema, gravado, previsualizar: setPrevia, recarregarTema: () => setVersao((v) => v + 1) }), [tema, gravado]);
  return <ContextoTema.Provider value={valor}>{children}</ContextoTema.Provider>;
}

export function useTema() {
  const ctx = useContext(ContextoTema);
  if (!ctx) throw new Error('useTema fora do ProvedorTema');
  return ctx;
}
