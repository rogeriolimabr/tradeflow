'use client';

import { useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, Download, Plus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { TabelaDados } from '@/components/comum/tabela-dados';
import { Paginacao } from '@/components/comum/paginacao';
import { Carregando } from '@/components/comum/carregando';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ErroCarga } from '@/components/comum/erro-carga';
import { FiltrosRecurso } from '@/components/recurso/filtros-recurso';
import { ValorCampo } from '@/components/recurso/valor-campo';
import { iconeDoRecurso } from '@/components/recurso/icones';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { RECURSOS, IMPORTAVEIS } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import { formatarNumero } from '@/nucleo/texto';
import { rotaFicha, rotaImportar, rotaNovo } from '@/lib/rotas';

/** Página de lista para qualquer cadastro do schema: pesquisa, filtros, ordenação, paginação. */
export function ListaRecurso({ recurso }) {
  const def = RECURSOS[recurso];
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  const { usuario, admin, empresaAtiva } = useSessao();

  const valores = useMemo(() => Object.fromEntries(params.entries()), [params]);
  const aoMudar = useCallback((parcial) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(parcial)) (v ? p.set(k, v) : p.delete(k));
    if (!('pagina' in parcial)) p.delete('pagina');
    router.replace(`${caminho}${p.size ? `?${p}` : ''}`, { scroll: false });
  }, [params, router, caminho]);

  const consulta = { ...valores, empresa_id: def.porEmpresa ? empresaAtiva || undefined : undefined };
  const { dados, erro, carregando, recarregar } = useCarregar(() => recursos.listar(recurso, consulta), [recurso, params.toString(), empresaAtiva]);

  const colunas = [
    ...def.campos.filter((c) => c.lista).map((c, i) => ({ chave: c.nome, rotulo: c.rotulo, ordenavel: c.tipo !== 'booleano', principal: i === 0, render: (r) => <ValorCampo campo={c} registro={r} links={false} /> })),
    ...(admin && def.porEmpresa && !empresaAtiva ? [{ chave: 'empresa', rotulo: 'Empresa', render: (r) => r._empresa ?? '—' }] : []),
    {
      chave: '_pendencias',
      rotulo: 'Pendências',
      render: (r) => (r.arquivado ? <Badge variant="cinza">Arquivado</Badge> : r._pendencias ? <Badge variant="amarelo"><AlertTriangle />{r._pendencias}</Badge> : <span className="text-muted-foreground">—</span>),
    },
  ];

  const acoes = (
    <>
      {IMPORTAVEIS.includes(recurso) && pode(usuario, 'criar', 'importar') && (
        <Button asChild variant="outline"><Link href={rotaImportar(recurso)}><Upload /> Importar</Link></Button>
      )}
      <Button asChild variant="outline"><a href={recursos.urlExportar(recurso, consulta)}><Download /> Exportar</a></Button>
      {pode(usuario, 'criar', recurso) && <Button asChild><Link href={rotaNovo(recurso)}><Plus /> Novo</Link></Button>}
    </>
  );

  return (
    <>
      <CabecalhoPagina titulo={def.rotulo} descricao={def.descricao} acoes={acoes}>
        {dados && <p className="text-muted-foreground mt-1 text-xs">{formatarNumero(dados.total)} registro(s)</p>}
      </CabecalhoPagina>
      <FiltrosRecurso recurso={recurso} def={def} valores={valores} aoMudar={aoMudar} empresaId={empresaAtiva} />
      {erro && <ErroCarga erro={erro} aoTentar={recarregar} />}
      {!erro && carregando && !dados && <Carregando linhas={8} />}
      {!erro && dados && (dados.itens.length ? (
        <div className={carregando ? 'opacity-60 transition-opacity' : ''}>
          <TabelaDados
            colunas={colunas}
            linhas={dados.itens}
            ordenar={valores.ordenar ?? def.ordemPadrao}
            aoOrdenar={(o) => aoMudar({ ordenar: o })}
            hrefLinha={(r) => rotaFicha(recurso, r.id)}
            destaqueLinha={(r) => r.arquivado}
          />
          <Paginacao pagina={dados.pagina} paginas={dados.paginas} total={dados.total} porPagina={dados.por_pagina} aoMudar={(p) => aoMudar({ pagina: String(p) })} />
        </div>
      ) : (
        <EstadoVazio icone={iconeDoRecurso(def)} titulo="Nada encontrado" texto="Ajuste a pesquisa ou os filtros, ou crie um registro novo." />
      ))}
    </>
  );
}
