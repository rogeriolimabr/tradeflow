'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { CATALOGO_PERMISSOES, RECURSOS } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import { alternarPermissao, CAPACIDADE_GERIR_FUNCOES } from '@/nucleo/rbac';
import { lerPermissoes } from '@/modulos/acesso/regras';
import type { Registro } from '@/nucleo/tipos';

// tipo-unknown: erro de carga vindo da API, só repassado ao componente de erro
interface Carga { dados: { itens: Registro[] } | null; erro: unknown; carregando: boolean; recarregar: () => void }
interface ErroDeApi { message?: string; detalhes?: { erros?: Record<string, string> } }

const R = 'funcoes_acesso';
const rotuloDe = (chave: string): string => RECURSOS[chave]?.rotulo ?? chave.replace(/_/g, ' ');

/** Matriz função × recurso × ação, editável só por quem tem a permissão «gerir_funcoes». O servidor valida tudo de novo. */
export function PaginaFuncoes() {
  const { usuario, admin, empresaAtiva } = useSessao();
  const podeEditar = pode(usuario, 'editar', CAPACIDADE_GERIR_FUNCOES);
  const { dados, erro, carregando, recarregar } = useCarregar(() => recursos.listar(R, { empresa_id: empresaAtiva || undefined, limite: 100 }), [empresaAtiva]) as Carga;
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
  const catalogo = Object.entries(CATALOGO_PERMISSOES).sort(([a], [b]) => rotuloDe(a).localeCompare(rotuloDe(b), 'pt'));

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
      <CabecalhoPagina titulo="Funções e permissões" descricao="O que cada função da empresa pode ver e fazer. Cada alteração fica no histórico." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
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
                <ul className="flex flex-col divide-y">
                  {catalogo.map(([chave, acoes]) => (
                    <li key={chave} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm font-medium">{rotuloDe(chave)}</span>
                      <span className="flex flex-wrap gap-4">
                        {acoes.map((a) => {
                          const ligada = (mapa[chave] ?? []).includes(a);
                          // Só se concede o que se tem: o servidor recusa o resto.
                          const livre = ligada || pode(usuario, a, chave);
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
