'use client';

import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { SeletorSimples } from '@/components/comum/seletor-simples';

/**
 * Select que lista registros de outro cadastro (campo tipo "ref").
 * Respeita o filtro do schema (ex.: só supervisores) e a empresa escolhida.
 */
export function SeletorReferencia({ recurso, campo, valor, aoMudar, empresaId, refAtual, rotuloVazio = '— nenhum —', id, invalido, rotuloAcessivel }) {
  const { dados, carregando } = useCarregar(
    () => recursos.opcoes(campo.ref, { empresa_id: empresaId || undefined, de: `${recurso}.${campo.nome}`, limite: 500 }),
    [campo.ref, recurso, campo.nome, empresaId],
  );
  const opcoes = (dados ?? []).map((o) => ({ valor: o.id, rotulo: o.detalhe ? `${o.titulo} · ${o.detalhe}` : o.titulo }));
  if (valor && refAtual && !opcoes.some((o) => o.valor === valor)) opcoes.unshift({ valor, rotulo: `${refAtual.titulo} (inativo)` });

  return (
    <SeletorSimples
      id={id}
      valor={valor}
      aoMudar={aoMudar}
      opcoes={opcoes}
      rotuloVazio={rotuloVazio}
      invalido={invalido}
      rotuloAcessivel={rotuloAcessivel}
      desativado={carregando}
      placeholder={carregando ? 'A carregar…' : opcoes.length ? 'Escolher…' : 'Sem opções'}
    />
  );
}
