'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SeletorSimples } from '@/components/comum/seletor-simples';
import { SeletorReferencia } from '@/components/recurso/seletor-referencia';
import { useSessao } from '@/components/app/sessao';
import { pode } from '@/nucleo/permissoes';

/**
 * Barra de pesquisa + filtros gerados a partir do schema (campos com `filtro: true`,
 * pendências e arquivados). `valores` são os parâmetros atuais; `aoMudar(parcial)` aplica.
 */
export function FiltrosRecurso({ recurso, def, valores, aoMudar, empresaId }) {
  const { usuario } = useSessao();
  const [texto, setTexto] = useState(valores.q ?? '');
  useEffect(() => setTexto(valores.q ?? ''), [valores.q]);
  useEffect(() => {
    const t = setTimeout(() => { if ((valores.q ?? '') !== texto) aoMudar({ q: texto }); }, 350);
    return () => clearTimeout(t);
  }, [texto, valores.q, aoMudar]);

  const campos = def.campos.filter((c) => c.filtro);
  const ativos = [...campos.map((c) => c.nome), 'pendencia', 'arquivados', 'q'].filter((k) => valores[k]);

  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="relative">
        <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" aria-hidden="true" />
        <Input className="pl-9" placeholder={`Pesquisar ${def.rotulo.toLowerCase()}…`} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Pesquisar" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {campos.map((c) => {
          const comum = { valor: valores[c.nome] ?? '', aoMudar: (v) => aoMudar({ [c.nome]: v }), rotuloAcessivel: c.rotulo };
          // Filtro por referência só se o perfil pode ler esse cadastro (senão o pedido seria recusado).
          if (c.tipo === 'ref' && !pode(usuario, 'ler', c.ref)) return null;
          if (c.tipo === 'ref') return <SeletorReferencia key={c.nome} recurso={recurso} campo={c} empresaId={empresaId} rotuloVazio={`${c.rotulo}: todos`} {...comum} />;
          if (c.tipo === 'data') return <Input key={c.nome} type="date" aria-label={c.rotulo} title={c.rotulo} value={comum.valor} onChange={(e) => comum.aoMudar(e.target.value)} />;
          if (c.tipo !== 'booleano' && !c.opcoes) return null; // tipo sem filtro por lista (ex.: texto livre): usa a pesquisa
          const opcoes = c.tipo === 'booleano' ? [{ valor: 'true', rotulo: 'Sim' }, { valor: 'false', rotulo: 'Não' }] : c.opcoes.map((o) => ({ valor: o.valor, rotulo: o.rotulo }));
          return <SeletorSimples key={c.nome} {...comum} rotuloVazio={`${c.rotulo}: todos`} opcoes={opcoes} />;
        })}
        {def.pendencias?.length > 0 && (
          <SeletorSimples valor={valores.pendencia ?? ''} aoMudar={(v) => aoMudar({ pendencia: v })} rotuloVazio="Pendências: todas" rotuloAcessivel="Pendência" opcoes={def.pendencias.map((p) => ({ valor: p.chave, rotulo: p.rotulo }))} />
        )}
        <SeletorSimples valor={valores.arquivados ?? ''} aoMudar={(v) => aoMudar({ arquivados: v })} rotuloVazio="Só ativos" rotuloAcessivel="Arquivados" opcoes={[{ valor: 'so', rotulo: 'Só arquivados' }, { valor: 'todos', rotulo: 'Ativos e arquivados' }]} />
      </div>
      {ativos.length > 0 && (
        <div>
          <Button variant="ghost" size="sm" onClick={() => { setTexto(''); aoMudar(Object.fromEntries(ativos.map((k) => [k, '']))); }}>
            <X /> Limpar filtros
          </Button>
        </div>
      )}
    </div>
  );
}
