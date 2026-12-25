'use client';

import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { contarEmailsAutorizados, linkGestaoExpirado, ordenarLinksGestao, resumoDeLinksGestao, ROTULO_TIPO_LINK_GESTAO, type LinkGestaoEcra } from '@/modulos/campo/links-gestao-ecra';

type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };

/** Links de gestão da empresa (réplica de LinkGestaoEmpresaCampo): só leitura. O token, o hash e os e-mails nunca se mostram; só a contagem de e-mails. */
export function PaginaLinksGestaoCampo() {
  const carga = useCarregar(() => recursos.listar('links_gestao_empresa', { por_pagina: 200 }), []) as Carga<{ itens: LinkGestaoEcra[]; total?: number }>;
  const agora = Date.now();
  const registos = ordenarLinksGestao(carga.dados?.itens ?? [], agora);
  const r = resumoDeLinksGestao(registos, agora);

  return (
    <div>
      <CabecalhoPagina titulo="Links de gestão" descricao="Links para a gestão da empresa ver o painel; só a gestão gera e revoga." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {carga.erro && <ErroCarga erro={carga.erro} aoTentar={carga.recarregar} />}
      <AvisoListaParcial total={carga.dados?.total} carregados={carga.dados?.itens?.length} />
      {carga.carregando && !carga.dados && <Carregando />}
      {carga.dados && !registos.length && <EstadoVazio titulo="Sem links de gestão" texto="Os links gerados para a gestão das empresas aparecem aqui." acao={null} />}
      {registos.length > 0 && (
        <section className="grid gap-3">
          <p className="text-sm">{r.validos} válido(s) · {r.expirados} expirado(s) · {r.revogados} revogado(s) · {r.acessos} acesso(s)</p>
          <ul className="grid gap-2">
            {registos.map((l) => (
              <li key={l.id} className="bg-card rounded-xl border p-3">
                <p className="text-sm font-medium">{l.empresa_nome || 'Empresa sem nome'} · {ROTULO_TIPO_LINK_GESTAO[l.tipo ?? ''] ?? l.tipo ?? '—'} · {l.ativo === false ? 'Revogado' : linkGestaoExpirado(l, agora) ? 'Expirado' : 'Válido'}</p>
                <p className="text-muted-foreground text-xs">{contarEmailsAutorizados(l.emails_autorizados)} e-mail(s) autorizado(s) · {l.acessos ?? 0} acesso(s) · último {l.ultimo_acesso_em ?? '—'}{l.expira_em ? ` · expira em ${l.expira_em}` : ''}{l.ativo === false && l.revogado_em ? ` · revogado em ${l.revogado_em}` : ''}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
