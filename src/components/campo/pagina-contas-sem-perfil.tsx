'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { ordenarContasSemPerfil, resumoDeContasSemPerfil, type ContaSemPerfilEcra } from '@/modulos/campo/contas-sem-perfil-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
/** Contas sem perfil: só leitura (a edição faz-se no recurso, só a equipa). */
export function PaginaContasSemPerfil() {
  const carga = useCarregar(() => recursos.listar('contas_sem_perfil_campo', { por_pagina: 200 }), []) as Carga<{ itens: ContaSemPerfilEcra[]; total?: number }>;
  const registos = ordenarContasSemPerfil(carga.dados?.itens ?? []);
  const r = resumoDeContasSemPerfil(registos);

  return (
    <div>
      <CabecalhoPagina titulo="Contas sem perfil" descricao="Contas que entraram sem perfil: por tratar primeiro." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem contas" texto="As contas sem perfil aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.porTratar} por tratar · {r.duplicadas} duplicada(s)</p>
          <ul className="grid gap-2">
            {registos.map((a) => (
              <li key={a.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{a.email || 'Sem e-mail'}{a.nome ? ` · ${a.nome}` : ''}</p>
                <p className="text-muted-foreground text-xs">{a.marcado_duplicado ? 'duplicada' : 'por tratar'}{a.ultimo_acesso ? ` · último acesso ${a.ultimo_acesso}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
