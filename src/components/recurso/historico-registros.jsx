'use client';

import { useState } from 'react';
import { History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Carregando } from '@/components/comum/carregando';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useCarregar } from '@/hooks/use-carregar';
import { historico } from '@/lib/api';
import { RECURSOS } from '@/nucleo/registro';
import { formatarDataHora } from '@/nucleo/texto';

const ACOES = {
  criar: ['Criou', 'verde'], editar: ['Editou', 'azul'], arquivar: ['Arquivou', 'amarelo'], restaurar: ['Restaurou', 'roxo'],
  excluir: ['Excluiu', 'vermelho'], redefinir_senha: ['Redefiniu a senha', 'amarelo'], trocar_senha: ['Trocou a senha', 'cinza'],
};

function rotuloCampo(recurso, nome) {
  return RECURSOS[recurso]?.campos.find((c) => c.nome === nome)?.rotulo ?? nome;
}

function texto(v) {
  if (v === null || v === undefined || v === '') return '∅';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  return String(v);
}

/** Linha do tempo de alterações. `filtro` = parâmetros da API (recurso, registro_id, empresa_id…). */
export function HistoricoRegistros({ filtro = {}, porPagina = 20, mostrarRegistro = true }) {
  const [pagina, setPagina] = useState(1);
  const chave = JSON.stringify(filtro);
  const { dados, erro, carregando, recarregar } = useCarregar(() => historico({ ...filtro, pagina, por_pagina: porPagina }), [chave, pagina]);

  if (erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (!dados) return <Carregando linhas={4} />;
  if (!dados.itens.length) return <EstadoVazio icone={History} titulo="Sem alterações registadas" />;

  return (
    <div className={carregando ? 'opacity-60' : ''}>
      <ol className="relative flex flex-col gap-4 border-l border-dashed pl-5">
        {dados.itens.map((a) => {
          const [rotulo, cor] = ACOES[a.acao] ?? [a.acao, 'cinza'];
          return (
            <li key={a.id} className="text-sm">
              <span className="bg-primary absolute -left-[5px] mt-1.5 size-2.5 rounded-full" aria-hidden="true" />
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={cor}>{rotulo}</Badge>
                {mostrarRegistro && <span className="font-medium">{RECURSOS[a.recurso]?.singular ?? a.recurso}: {a.registro_titulo}</span>}
              </div>
              <p className="text-muted-foreground mt-0.5 text-xs">{a.usuario_nome} · {formatarDataHora(a.em)}</p>
              {a.alteracoes && Object.keys(a.alteracoes).length > 0 && (
                <ul className="bg-muted/40 mt-2 flex flex-col gap-1 rounded-md p-2 text-xs">
                  {Object.entries(a.alteracoes).map(([campo, [antes, depois]]) => (
                    <li key={campo} className="break-words">
                      <strong>{rotuloCampo(a.recurso, campo)}:</strong> <span className="line-through opacity-60">{texto(antes)}</span> → {texto(depois)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      {dados.paginas > 1 && (
        <div className="mt-4 flex justify-between">
          <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Mais recentes</Button>
          <Button variant="outline" size="sm" disabled={pagina >= dados.paginas} onClick={() => setPagina((p) => p + 1)}>Mais antigas</Button>
        </div>
      )}
    </div>
  );
}
