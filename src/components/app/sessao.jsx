'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api, recursos, tokenDaApp } from '@/lib/api';
import { ehAdmin } from '@/nucleo/permissoes';
import { recursoInquilino } from '@/nucleo/registro';

const ContextoSessao = createContext(null);
const CHAVE_EMPRESA = 'tf_empresa_contexto';
// Última sessão confirmada pelo servidor (só dados públicos do usuário). Permite abrir a app sem internet;
// o servidor volta a validar a sessão em cada envio, por isso isto nunca dá acesso a mais nada.
const CHAVE_SESSAO = 'tf_sessao';
const lerSessaoGuardada = () => { try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO) ?? 'null'); } catch { return null; } };
const guardarSessao = (u) => { try { if (u) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(u)); else localStorage.removeItem(CHAVE_SESSAO); } catch { /* ignora */ } };

export function ProvedorSessao({ children }) {
  const router = useRouter();
  const caminho = usePathname();
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [empresas, setEmpresas] = useState([]);
  const [empresaContexto, setEmpresaContextoState] = useState('');
  const [semLigacao, setSemLigacao] = useState(false);
  const [verComo, setVerComo] = useState(null);

  const recarregar = useCallback(async () => {
    try {
      const { usuario: u, ver_como: modo } = await api('/auth/eu');
      setUsuario(u);
      setVerComo(modo ?? null);
      setSemLigacao(false);
      guardarSessao(u);
      if (ehAdmin(u) && !u.deve_trocar_senha) {
        setEmpresas(await recursos.opcoes(recursoInquilino(), { limite: 500 }));
      }
      return u;
    } catch (e) {
      if (e.status === 0) {
        const guardado = lerSessaoGuardada();
        if (guardado) { setUsuario(guardado); setSemLigacao(true); return guardado; }
      }
      if (e.status === 401) { guardarSessao(null); tokenDaApp.limpar(); router.replace(`/entrar?voltar=${encodeURIComponent(caminho)}`); }
      throw e;
    } finally {
      setCarregando(false);
    }
  }, [router, caminho]);

  useEffect(() => {
    try { setEmpresaContextoState(localStorage.getItem(CHAVE_EMPRESA) ?? ''); } catch { /* ignora */ }
    recarregar().catch(() => {});
    const expirada = () => { guardarSessao(null); tokenDaApp.limpar(); router.replace('/entrar'); };
    const voltouRede = () => recarregar().catch(() => {});
    window.addEventListener('online', voltouRede);
    const trocar = () => setUsuario((u) => (u ? { ...u, deve_trocar_senha: true } : u));
    window.addEventListener('tf:sessao-expirada', expirada);
    window.addEventListener('tf:trocar-senha', trocar);
    return () => {
      window.removeEventListener('tf:sessao-expirada', expirada);
      window.removeEventListener('tf:trocar-senha', trocar);
      window.removeEventListener('online', voltouRede);
    };
    // Carrega só uma vez ao montar a área autenticada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setEmpresaContexto = useCallback((id) => {
    setEmpresaContextoState(id || '');
    try {
      if (id) localStorage.setItem(CHAVE_EMPRESA, id);
      else localStorage.removeItem(CHAVE_EMPRESA);
    } catch { /* ignora */ }
  }, []);

  const sair = useCallback(async () => {
    await api('/auth/sair', { metodo: 'POST' }).catch(() => {});
    guardarSessao(null);
    tokenDaApp.limpar();
    setUsuario(null);
    router.replace('/entrar');
  }, [router]);

  const valor = useMemo(() => {
    const admin = ehAdmin(usuario);
    const contextoValido = admin && empresas.some((e) => e.id === empresaContexto) ? empresaContexto : '';
    return {
      usuario,
      carregando,
      /** true = a app abriu sem internet com a última sessão guardada. */
      semLigacao,
      /** Modo «Ver como função» desta sessão (TVERCOMO): { empresa_nome, funcao_nome, … } ou null. */
      verComo,
      empresas,
      admin,
      /** Empresa usada nos filtros: o admin escolhe; os outros papéis ficam na própria. */
      empresaAtiva: admin ? contextoValido : usuario?.empresa_id ?? '',
      setEmpresaContexto,
      recarregar,
      sair,
    };
  }, [usuario, carregando, semLigacao, verComo, empresas, empresaContexto, setEmpresaContexto, recarregar, sair]);

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>;
}

export function useSessao() {
  const ctx = useContext(ContextoSessao);
  if (!ctx) throw new Error('useSessao fora do ProvedorSessao');
  return ctx;
}
