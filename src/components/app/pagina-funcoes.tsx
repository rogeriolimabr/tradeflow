'use client';

import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ErroCarga } from '@/components/comum/erro-carga';
import { BotaoVerComo } from '@/components/app/ver-como';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { recursos } from '@/lib/api';
import { CATALOGO_PERMISSOES, RECURSOS } from '@/nucleo/registro';
import { MODULOS } from '@/modulos/index.js';
import { estadoDaSecao, marcarSecao, secoesPorModulo } from '@/nucleo/permissoes-modulos';
import { pode } from '@/nucleo/permissoes';
import { alternarPermissao, CAPACIDADE_GERIR_FUNCOES } from '@/nucleo/rbac';
import { lerPermissoes } from '@/modulos/acesso/regras';
import type { Registro } from '@/nucleo/tipos';

// tipo-unknown: erro de carga vindo da API, só repassado ao componente de erro
interface Carga { dados: { itens: Registro[]; total?: number } | null; erro: unknown; carregando: boolean; recarregar: () => void }
interface ErroDeApi { message?: string; detalhes?: { erros?: Record<string, string> } }

const R = 'funcoes_acesso';
const rotuloDe = (chave: string): string => RECURSOS[chave]?.rotulo ?? chave.replace(/_/g, ' ');

/** Matriz função × recurso × ação, editável só por quem tem a permissão «gerir_funcoes». O servidor valida tudo de novo. */
export function PaginaFuncoes() {
  const { usuario, admin, empresaAtiva } = useSessao();
  const podeEditar = pode(usuario, 'editar', CAPACIDADE_GERIR_FUNCOES);
  const { dados, erro, carregando, recarregar } = useCarregar(() => recursos.listar(R, { empresa_id: empresaAtiva || undefined, por_pagina: 100 }), [empresaAtiva]) as Carga;
  const [escolhida, setEscolhida] = useState<string>('');
  const [mapa, setMapa] = useState<Record<string, readonly string[]>>({});
  const [gravando, setGravando] = useState(false);

  const funcoes = useMemo(() => dados?.itens ?? [], [dados]);
  const atual = funcoes.find((f) => f.id === escolhida) ?? null;

  useEffect(() => {
    if (!escolhida && funcoes[0]) setEscolhida(funcoes[0].id);
  }, [funcoes, escolhida]);
  useEffect(() => { setMapa(atual ? lerPermissoes(atual.permissoes) : {}); }, [atual]);

  if (!podeEditar) return <EstadoVazio titulo="Sem permissão" texto="O seu perfil não pode gerir funções e permissões." acao={null} />;
  if (admin && !empresaAtiva) return <EstadoVazio titulo="Escolha uma empresa" texto="Escolha a empresa no seletor para gerir as funções dela." acao={null} />;
  if (carregando) return <Carregando />;
  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;

  const alterado = atual ? JSON.stringify(mapa) !== JSON.stringify(lerPermissoes(atual.permissoes)) : false;
  // Só se concede o que se tem: o servidor recusa o resto.
  const concede = (a: string, c: string): boolean => pode(usuario, a, c);
  const secoes = secoesPorModulo(MODULOS, CATALOGO_PERMISSOES).map((sec) => ({ ...sec, chaves: [...sec.chaves].sort((a, b) => rotuloDe(a).localeCompare(rotuloDe(b), 'pt')) }));

  async function gravar() {
    if (!atual) return;
    setGravando(true);
    try {
      await recursos.atualizar(R, atual.id, { permissoes: JSON.stringify(mapa) });
      toast.success('Permissões gravadas.');
      recarregar();
    } catch (e) {
      const er = e as ErroDeApi;
      toast.error(er.detalhes?.erros?.permissoes ?? er.message ?? 'Não foi possível gravar.');
    } finally { setGravando(false); }
  }

  return (
    <>
      <CabecalhoPagina titulo="Funções e permissões" descricao="O que cada função da empresa pode ver e fazer. Cada alteração fica no histórico." voltarPara={null} acoes={<BotaoVerComo className="min-h-10" />}>{null}</CabecalhoPagina>
      <AvisoListaParcial total={dados?.total} carregados={dados?.itens?.length} />
      {funcoes.length === 0 ? <EstadoVazio titulo="Sem funções" texto="Esta empresa ainda não tem funções configuradas." acao={null} /> : (
        <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
          <nav aria-label="Funções" className="flex flex-row flex-wrap gap-2 md:flex-col">
            {funcoes.map((f) => (
              <Button key={f.id} size="default" variant={f.id === escolhida ? 'default' : 'outline'} className="min-h-10 justify-start" onClick={() => setEscolhida(f.id)}>
                {String(f.nome)}{f.ativo === false ? ' (inativa)' : ''}
              </Button>
            ))}
          </nav>
          {atual && (
            <Card className="gap-4">
              <CardHeader className=""><CardTitle className="">{String(atual.nome)}</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  {secoes.map((sec) => {
                    const estado = estadoDaSecao(mapa, sec.chaves, CATALOGO_PERMISSOES, concede);
                    const idSec = `perm-modulo-${sec.modulo}`;
                    return (
                      <details key={sec.modulo} className="rounded-md border" open={estado !== 'nenhuma'}>
                        <summary className="flex min-h-10 cursor-pointer items-center gap-3 px-3 text-sm font-semibold">
                          <Checkbox
                            className="" id={idSec} aria-label={`Marcar tudo de ${sec.rotulo}`}
                            checked={estado === 'todas' ? true : estado === 'algumas' ? 'indeterminate' : false}
                            onClick={(e: MouseEvent) => e.stopPropagation()}
                            onCheckedChange={() => setMapa((m) => marcarSecao(m, sec.chaves, CATALOGO_PERMISSOES, estado !== 'todas', concede))}
                          />
                          {sec.rotulo}
                        </summary>
                        <ul className="flex flex-col divide-y border-t px-3">
                          {sec.chaves.map((chave) => (
                            <li key={chave} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                              <span className="text-sm font-medium">{rotuloDe(chave)}</span>
                              <span className="flex flex-wrap gap-4">
                                {(CATALOGO_PERMISSOES[chave] ?? []).map((a) => {
                                  const ligada = (mapa[chave] ?? []).includes(a);
                                  const livre = ligada || concede(a, chave);
                                  const id = `perm-${chave}-${a}`;
                                  return (
                                    <label key={a} htmlFor={id} className="flex min-h-8 items-center gap-2 text-sm">
                                      <Checkbox className="" id={id} checked={ligada} disabled={!livre} onCheckedChange={(v: boolean | 'indeterminate') => setMapa((m) => alternarPermissao(m, chave, a, v === true))} />{a}
                                    </label>
                                  );
                                })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    );
                  })}
                </div>
                <div className="flex justify-end">
                  <Button size="default" variant="default" className="" onClick={gravar} disabled={!alterado || gravando}>{gravando ? 'A gravar…' : 'Gravar'}</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
