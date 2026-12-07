'use client';

import { useEffect, useState } from 'react';
import { Building2, WifiOff } from 'lucide-react';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { campo } from '@/lib/api';
import { pode } from '@/nucleo/permissoes';
import { opcao, campo as campoDe, rotuloPapel } from '@/nucleo/registro';
import { proximaAcaoSupervisor } from '@/modulos/campo/regras';
import { FaixaDia } from './faixa-dia';
import { AcaoPrincipal } from './acao-principal';
import { Pulso } from './pulso';
import { ListaPendencias } from './lista-pendencias';
import { ListaEquipa } from './lista-equipa';

const CHAVE_CACHE = 'tf_inicio_supervisor';
/** Última resposta guardada no aparelho, por empresa e dia (internet instável: mostra-se com aviso). */
function guardada(empresa, pedido) {
  try { const c = JSON.parse(localStorage.getItem(CHAVE_CACHE) ?? 'null'); return c && c.empresa === empresa && c.pedido === pedido ? c : null; } catch { return null; }
}

/** Início de quem acompanha a equipa: uma ação em destaque, o pulso do dia, as pendências e a equipa como uma rota. */
export function InicioSupervisor() {
  const { usuario, empresaAtiva } = useSessao();
  const [dia, setDia] = useState('');
  const { dados, erro, carregando, recarregar } = useCarregar(
    () => (empresaAtiva ? campo.inicioSupervisor({ empresa_id: empresaAtiva, data: dia || undefined }) : Promise.resolve(null)),
    [empresaAtiva, dia],
  );
  const [copia, setCopia] = useState(null);

  useEffect(() => {
    if (erro && empresaAtiva) setCopia(guardada(empresaAtiva, dia) ?? null);
    else if (dados) {
      try { localStorage.setItem(CHAVE_CACHE, JSON.stringify({ empresa: dados.empresa.id, pedido: dia, em: new Date().toISOString(), dados })); } catch { /* sem espaço: ignora */ }
      setCopia(null);
    }
  }, [dados, erro, empresaAtiva, dia]);

  if (!empresaAtiva) return <EstadoVazio icone={Building2} titulo="Escolha uma empresa" texto="O início mostra uma operação de cada vez. Escolha a empresa no seletor do topo." />;
  // Com erro, os dados anteriores podem ser de outro dia: só a cópia do mesmo pedido serve.
  const d = erro ? copia?.dados : dados;
  if (!d) return erro ? <ErroCarga erro={erro} aoTentar={recarregar} /> : <Carregando linhas={6} />;

  const acao = proximaAcaoSupervisor(d, { podeTratar: pode(usuario, 'editar', 'ocorrencias') });
  const p = d.pulso;
  const rotuloAusencia = (v) => opcao(campoDe('ponto', 'tipo'), v)?.rotulo ?? v;
  const rotuloFuncao = (v) => opcao(campoDe('colaboradores', 'funcao'), v)?.rotulo ?? v;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <FaixaDia titulo={`Início · ${rotuloPapel(usuario.papel)}`} contexto={d.empresa.nome} dia={d.dia} codigoDia={d.dia_semana} hoje={d.hoje} hora={d.hora} aoMudarDia={setDia} />

      {copia && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-dashed p-3 text-sm">
          <WifiOff className="text-alerta size-4 shrink-0" aria-hidden="true" />
          Sem ligação. A mostrar a cópia guardada neste aparelho às {new Date(copia.em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' })} (hora de Luanda).
          <button type="button" className="ml-auto font-medium underline underline-offset-4" onClick={recarregar}>Tentar de novo</button>
        </p>
      )}
      {carregando && dados && <span className="sr-only" role="status">A atualizar…</span>}

      <AcaoPrincipal {...acao} />

      <Pulso itens={[
        { chave: 'loja', rotulo: 'Em loja agora', valor: d.eh_hoje ? p.em_loja : null, detalhe: d.eh_hoje ? 'com visita aberta' : 'só para hoje' },
        { chave: 'visitas', rotulo: 'Visitas', valor: p.visitas, detalhe: p.previstas ? `de ${p.previstas} no roteiro` : 'sem roteiro definido', href: `/r/visitas?data=${d.dia}` },
        { chave: 'raio', rotulo: 'Check-in no raio', valor: p.dentro_raio_pct === null ? null : `${p.dentro_raio_pct}%`, detalhe: p.dentro_raio_pct === null ? 'sem GPS registado' : 'das visitas com GPS', tom: p.dentro_raio_pct !== null && p.dentro_raio_pct < 80 ? 'alerta' : 'neutro' },
        { chave: 'ruptura', rotulo: 'Ruptura', valor: p.ruptura_pct === null ? null : `${String(p.ruptura_pct).replace('.', ',')}%`, detalhe: p.levantamentos ? `${p.levantamentos} produtos levantados` : 'sem levantamentos', tom: p.ruptura_pct >= 20 ? 'perigo' : 'neutro', href: `/r/levantamentos?data=${d.dia}` },
      ]} />

      <ListaPendencias itens={d.pendencias} />

      <ListaEquipa pessoas={d.equipa} ehHoje={d.eh_hoje} rotuloAusencia={rotuloAusencia} rotuloFuncao={rotuloFuncao}
        hrefPessoa={(x) => `/r/visitas?colaborador_id=${encodeURIComponent(x.id)}&data=${d.dia}`} />

    </div>
  );
}
