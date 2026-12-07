'use client';

import { useEffect, useState } from 'react';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { useSessao } from '@/components/app/sessao';
import { useDiaCampo } from '@/hooks/use-dia-campo';
import { NA_APP } from '@/lib/api';
import { comprimirImagem, obterPosicao } from '@/lib/dispositivo';
import { RECURSOS, campo as campoDe } from '@/nucleo/registro';
import { formatarData } from '@/nucleo/texto';
import { avaliarCheckin, dataDeLuanda } from '@/modulos/campo/regras';
import { TIPO_FOTO, FOTOS_DA_VISITA, SITUACAO_PRODUTO } from '@/modulos/campo/opcoes';
import { EstadoSincronizacao } from './estado-sincronizacao';
import { ListaLojasDia } from './lista-lojas-dia';
import { PainelCheckin } from './painel-checkin';
import { VisitaEmCurso } from './visita-em-curso';
import { LevantamentoProdutos } from './levantamento-produtos';
import { CapturaFotos } from './captura-fotos';
import { CartaoPonto } from './cartao-ponto';

const FOTOS = TIPO_FOTO.filter((t) => FOTOS_DA_VISITA.includes(t.valor));

/** Ecrã do promotor no telemóvel: ponto, roteiro do dia, check-in, levantamento, fotos e check-out. Funciona sem internet. */
export function PaginaCampo() {
  const { usuario } = useSessao();
  const { dia, fila, estado, acoes } = useDiaCampo(usuario.id);
  const [lojaEscolhida, setLojaEscolhida] = useState(null);

  useEffect(() => {
    // Na app nativa os ecrãs já vêm dentro da app; o service worker só serve o site.
    if (!NA_APP && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  if (!dia) return estado.erro ? <ErroCarga erro={{ message: estado.erro }} aoTentar={acoes.recarregar} /> : <Carregando />;

  const lojaPorId = new Map(dia.lojas.map((l) => [l.id, l]));
  const aberta = dia.visita_aberta;
  const lojaAberta = aberta ? lojaPorId.get(aberta.loja_id) : null;
  const semFicha = !dia.colaborador_id;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <CabecalhoPagina titulo="Trabalho de campo" descricao={`${formatarData(dia.data)}${estado.origem === 'local' ? ' · dados guardados no telemóvel' : ''}`} />
      <EstadoSincronizacao online={estado.online} enviando={estado.enviando} pendentes={fila.pendentes} falhas={fila.falhas}
        rotuloRecurso={(r) => RECURSOS[r]?.singular ?? r} aoEnviar={acoes.enviar} aoDescartar={acoes.descartar} />
      {estado.origem === 'local' && dia.data < dataDeLuanda() && (
        <p role="status" className="rounded-xl border border-dashed p-3 text-sm">
          Sem internet desde {formatarData(dia.data)}: o roteiro mostrado é desse dia. Pode registar normalmente — cada registo fica com a data e a hora em que foi feito, e o roteiro de hoje aparece quando a ligação voltar.
        </p>
      )}
      {fila.deOutros > 0 && (
        <p role="status" className="text-muted-foreground rounded-xl border border-dashed p-3 text-sm">
          Há {fila.deOutros} registo(s) de outra pessoa guardados neste aparelho. Só são enviados quando essa pessoa entrar — nunca em seu nome.
        </p>
      )}
      {semFicha && <p role="alert" className="rounded-xl border border-yellow-500 p-3 text-sm">O seu acesso não está ligado a uma ficha de colaborador. Peça ao gestor para fazer a ligação em Acesso → Usuários.</p>}
      <CartaoPonto registo={dia.ponto} obterPosicao={obterPosicao} aoEntrar={acoes.pontoEntrada} aoSair={acoes.pontoSaida} />

      {aberta && (
        <VisitaEmCurso
          titulo={lojaAberta?.nome ?? 'Visita em curso'}
          inicio={aberta.checkin_em}
          obterPosicao={obterPosicao}
          aoCheckout={acoes.checkout}
          separadores={[
            {
              chave: 'produtos', rotulo: 'Produtos',
              conteudo: <LevantamentoProdutos produtos={dia.produtos} situacoes={SITUACAO_PRODUTO} campoSituacao={campoDe('levantamentos', 'situacao')} feitos={aberta._levantados} aoRegistar={acoes.levantar} />,
            },
            {
              chave: 'fotos', rotulo: 'Fotos',
              conteudo: <CapturaFotos tipos={FOTOS} feitos={aberta._fotos} comprimir={comprimirImagem} aoTirar={acoes.foto} />,
            },
          ]}
        />
      )}

      {!aberta && lojaEscolhida && (
        <PainelCheckin loja={lojaEscolhida} obterPosicao={obterPosicao} avaliar={avaliarCheckin}
          aoCancelar={() => setLojaEscolhida(null)}
          aoConfirmar={async (dados) => { await acoes.checkin(dados); setLojaEscolhida(null); }} />
      )}

      {!aberta && !lojaEscolhida && (
        <ListaLojasDia
          lojas={dia.lojas}
          planeadas={dia.roteiro.map((r) => r.loja_id)}
          concluidas={dia.visitas.filter((v) => v.status !== 'EM_CURSO').map((v) => v.loja_id)}
          desativado={semFicha}
          aoEscolher={setLojaEscolhida}
          textoVazio="A sua empresa ainda não tem lojas ativas."
        />
      )}
    </div>
  );
}
