'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { AvisoListaParcial } from '@/components/comum/aviso-lista-parcial';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useCarregar } from '@/hooks/use-carregar';
import { campo, recursos } from '@/lib/api';
import type { PerguntaParaResponder } from '@/modulos/campo/quiz';
import { mensagemDoResultado, perguntasEmFalta, podeEnviarQuiz, respostasEmJson, resumoDoTreinamento, type TentativaEcra } from '@/modulos/campo/quiz-ecra';

type Pagina<T> = { itens: T[]; total?: number };
type Treinamento = { id: string; titulo: string; status?: string | null };
type Carga<T> = { dados: T | null; erro: Error | null; carregando: boolean; recarregar: () => void };
type ErroDeApi = Error & { erros?: Record<string, string> };

/** Quiz de formação do campo (réplica de TentativaQuizCampo): as perguntas vêm sem a resposta certa; o servidor corrige e numera a tentativa. */
export function PaginaQuiz() {
  const treinos = useCarregar(() => recursos.listar('treinamentos', { por_pagina: 100 }), []) as Carga<Pagina<Treinamento>>;
  const tentativas = useCarregar(() => recursos.listar('tentativas_quiz_campo', { por_pagina: 100 }), []) as Carga<Pagina<TentativaEcra>>;
  const [escolhido, setEscolhido] = useState('');
  const [escolhas, setEscolhas] = useState<Record<string, number>>({});
  const [aEnviar, setAEnviar] = useState(false);
  const ativos = (treinos.dados?.itens ?? []).filter((t) => t.status === 'ATIVO');
  const treinoId = escolhido && ativos.some((t) => t.id === escolhido) ? escolhido : '';
  const perguntas = useCarregar(() => (treinoId ? campo.perguntasQuiz({ treinamento_id: treinoId }) : Promise.resolve(null)), [treinoId]) as Carga<{ perguntas: PerguntaParaResponder[] } | null>;
  const lista = perguntas.dados?.perguntas ?? [];
  const faltam = perguntasEmFalta(lista, escolhas).length;

  function escolher(id: string) { setEscolhido(id); setEscolhas({}); }

  async function enviar() {
    const json = respostasEmJson(lista, escolhas);
    if (!json) return;
    setAEnviar(true);
    try {
      const t = await recursos.criar('tentativas_quiz_campo', { treinamento_id: treinoId, respostas_json: json }) as TentativaEcra;
      if (t.aprovado === 'SIM') toast.success(mensagemDoResultado(t)); else toast.error(mensagemDoResultado(t));
      setEscolhas({});
      tentativas.recarregar();
    } catch (e) {
      const er = e as ErroDeApi;
      toast.error(er.erros?.respostas_json ?? er.erros?.colaborador_id ?? er.message ?? 'Não foi possível enviar o quiz.');
    } finally { setAEnviar(false); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Quiz de formação" descricao="Escolha o treinamento e responda a todas as perguntas. Passa com 70 % ou mais." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      {treinos.erro && <ErroCarga erro={treinos.erro} aoTentar={treinos.recarregar} />}
      <AvisoListaParcial total={treinos.dados?.total} carregados={treinos.dados?.itens?.length} />
      <AvisoListaParcial total={tentativas.dados?.total} carregados={tentativas.dados?.itens?.length} />
      {treinos.carregando && !treinos.dados && <Carregando />}
      {treinos.dados && !ativos.length && <EstadoVazio titulo="Sem treinamentos ativos" texto="Quando houver um treinamento com quiz, aparece aqui." acao={null} />}
      {ativos.length > 0 && (
        <ul className="mb-4 grid gap-2">
          {ativos.map((t) => {
            const r = resumoDoTreinamento(tentativas.dados?.itens ?? [], t.id);
            return (
              <li key={t.id} className="bg-card flex items-center gap-3 rounded-xl border p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.titulo}</p>
                  <p className="text-muted-foreground text-xs">{r.tentativas ? `${r.tentativas} tentativa(s) · melhor nota ${r.melhorNota ?? '—'} %` : 'Ainda sem tentativas'}</p>
                </div>
                {r.aprovado && <Badge variant="verde" className="">Aprovado</Badge>}
                <Button variant={t.id === treinoId ? 'default' : 'outline'} className="" size="sm" onClick={() => escolher(t.id)}>{t.id === treinoId ? 'A responder' : 'Fazer quiz'}</Button>
              </li>
            );
          })}
        </ul>
      )}
      {perguntas.erro && <ErroCarga erro={perguntas.erro} aoTentar={perguntas.recarregar} />}
      {perguntas.carregando && !perguntas.dados && treinoId && <Carregando />}
      {perguntas.dados && !lista.length && <EstadoVazio titulo="Quiz sem perguntas" texto="Este treinamento ainda não tem perguntas ativas." acao={null} />}
      {lista.length > 0 && (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
          {lista.map((p, i) => (
            <fieldset key={p.id} className="bg-card rounded-xl border p-3">
              <legend className="px-1 text-sm font-medium">{i + 1}. {p.enunciado}</legend>
              <div className="mt-1 grid gap-1">
                {p.opcoes.map((o, k) => (
                  <label key={k} className="flex items-center gap-2 text-sm">
                    <input type="radio" name={`p-${p.id}`} checked={escolhas[p.id] === k} onChange={() => setEscolhas((c) => ({ ...c, [p.id]: k }))} />
                    <span>{o}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <Button type="submit" variant="default" className="" size="default" disabled={!podeEnviarQuiz(lista, escolhas) || aEnviar}>{faltam ? `Faltam ${faltam} resposta(s)` : 'Enviar respostas'}</Button>
        </form>
      )}
    </div>
  );
}
