'use client';

import { useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { SeletorSimples } from '@/components/comum/seletor-simples';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { HistoricoRegistros } from '@/components/recurso/historico-registros';
import { useSessao } from '@/components/app/sessao';
import { RECURSOS, ORDEM_MENU } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';

/** Histórico completo de alterações, filtrável por cadastro. */
export function PaginaHistorico() {
  const { usuario, empresaAtiva } = useSessao();
  const [recurso, setRecurso] = useState('');
  if (!pode(usuario, 'ler', 'auditoria')) return <EstadoVazio titulo="Sem permissão" />;
  return (
    <>
      <CabecalhoPagina titulo="Histórico" descricao="Quem alterou o quê e quando." />
      <div className="mb-4 max-w-xs">
        <SeletorSimples valor={recurso} aoMudar={setRecurso} rotuloVazio="Todos os cadastros" rotuloAcessivel="Cadastro" opcoes={ORDEM_MENU.map((n) => ({ valor: n, rotulo: RECURSOS[n].rotulo }))} />
      </div>
      <HistoricoRegistros filtro={{ recurso: recurso || undefined, empresa_id: empresaAtiva || undefined }} porPagina={30} />
    </>
  );
}
