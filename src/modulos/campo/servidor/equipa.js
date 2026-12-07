// Início do supervisor: o que precisa de alguém agora (pendências) e onde está a equipa no dia.
// Só leitura, uma empresa de cada vez (nunca mistura empresas), datas e horas no fuso da operação (Luanda).
import { ErroHttp, ehErroHttp } from '../../../nucleo/servidor/http.ts';
import { pode } from '../../../nucleo/permissoes.ts';
import { SITUACOES_RUPTURA } from '../opcoes.js';
import { veEquipa, dataDeLuanda, diaDaSemana } from '../regras.js';

const DIA = /^\d{4}-\d{2}-\d{2}$/;
/** "HH:MM" no fuso de Luanda (UTC+1) — o mesmo para quem consulta de Luanda, do Brasil ou de Portugal. */
const horaDeLuanda = (iso) => (iso ? new Date(new Date(iso).getTime() + 3600000).toISOString().slice(11, 16) : null);
/** Ordem de atenção na lista da equipa: primeiro quem precisa de alguém. */
const ORDEM_ESTADO = { SEM_INICIO: 0, FORA_RAIO: 1, EM_LOJA: 2, AUSENTE: 3, TERMINOU: 4 };

export function criarEquipa({ store, registros }) {
  const lista = (usuario, recurso, filtros) => {
    try {
      return registros.filtrar(usuario, recurso, filtros);
    } catch (e) {
      if (ehErroHttp(e) && e.status === 403) return null; // sem permissão: o bloco não aparece
      throw e;
    }
  };

  function inicioSupervisor(usuario, consulta = {}) {
    if (!veEquipa((a, c) => pode(usuario, a, c))) throw new ErroHttp(403, 'Este início é para quem acompanha a equipa.');
    const empresa = usuario.empresa_id ?? consulta.empresa_id;
    if (!empresa) throw new ErroHttp(422, 'Escolha uma empresa: o início mostra uma operação de cada vez.');
    const hoje = dataDeLuanda();
    const dia = DIA.test(consulta.data ?? '') && consulta.data <= hoje ? consulta.data : hoje;
    const base = { empresa_id: empresa };
    const nome = (recurso, id) => (id ? registros.titulo(recurso, store.obter(recurso, id)) : null);

    const visitasDia = lista(usuario, 'visitas', { ...base, data: dia }) ?? [];
    const roteiro = lista(usuario, 'roteiros', { ...base, dia_semana: diaDaSemana(dia), ativo: 'true' }) ?? [];
    const pontoDia = lista(usuario, 'ponto', { ...base, data: dia, anulado: 'false' }) ?? [];
    const levDia = lista(usuario, 'levantamentos', { ...base, data: dia }) ?? [];
    const ocorrencias = lista(usuario, 'ocorrencias', base);

    // ---- Equipa: quem tem roteiro no dia ou registou alguma coisa
    const ids = new Set([...roteiro.map((r) => r.colaborador_id), ...visitasDia.map((v) => v.colaborador_id), ...pontoDia.map((p) => p.colaborador_id)].filter(Boolean));
    const equipa = [...ids].map((id) => {
      const c = store.obter('colaboradores', id);
      const vs = visitasDia.filter((v) => v.colaborador_id === id).sort((a, b) => String(a.checkin_em).localeCompare(String(b.checkin_em)));
      const previstas = roteiro.filter((r) => r.colaborador_id === id).length;
      const ponto = pontoDia.find((p) => p.colaborador_id === id);
      const aberta = vs.find((v) => v.status === 'EM_CURSO');
      const fora = vs.some((v) => v.dentro_raio === false);
      const ausente = ponto && ponto.tipo !== 'NORMAL' && ponto.tipo !== 'MEIO_PERIODO';
      const estado = ausente ? 'AUSENTE' : aberta ? (aberta.dentro_raio === false ? 'FORA_RAIO' : 'EM_LOJA') : vs.length ? (fora ? 'FORA_RAIO' : 'TERMINOU') : 'SEM_INICIO';
      return {
        id, nome: c?.nome ?? '(sem ficha)', funcao: c?.funcao ?? null, estado,
        ausencia: ausente ? ponto.tipo : null,
        loja_atual: aberta ? nome('lojas', aberta.loja_id) : null,
        desde: aberta ? horaDeLuanda(aberta.checkin_em) : null,
        visitas: vs.length, concluidas: vs.filter((v) => v.status === 'CONCLUIDA').length, previstas,
        primeira: horaDeLuanda(vs[0]?.checkin_em), visita_aberta: aberta?.id ?? null,
      };
    }).sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || a.nome.localeCompare(b.nome));

    // ---- Pendências: usam as mesmas regras das listas (o número bate com o que a lista mostra ao tocar)
    const q = (o) => new URLSearchParams({ empresa_id: empresa, ...o }).toString();
    const pendencia = (recurso, chave, itens) => {
      const p = registros.def(recurso).pendencias.find((x) => x.chave === chave);
      return itens ? itens.filter((r) => p.teste(r)).length : 0;
    };
    const visitasEmpresa = lista(usuario, 'visitas', base);
    const produtosPendentes = lista(usuario, 'produtos', { ...base, status: 'PENDENTE' });
    const pendencias = [
      ocorrencias && { chave: 'por_validar', rotulo: 'Evidências por validar', detalhe: 'O promotor já tratou; falta a sua confirmação.', total: pendencia('ocorrencias', 'por_validar', ocorrencias), href: `/r/ocorrencias?${q({ pendencia: 'por_validar' })}`, nivel: 'acao' },
      ocorrencias && { chave: 'atrasada', rotulo: 'Ocorrências com prazo vencido', detalhe: 'Ainda abertas depois do prazo.', total: pendencia('ocorrencias', 'atrasada', ocorrencias), href: `/r/ocorrencias?${q({ pendencia: 'atrasada' })}`, nivel: 'perigo' },
      visitasEmpresa && { chave: 'sem_checkout', rotulo: 'Visitas sem check-out', detalhe: 'De dias anteriores: a duração só conta depois de fechar.', total: pendencia('visitas', 'sem_checkout', visitasEmpresa), href: `/r/visitas?${q({ pendencia: 'sem_checkout' })}`, nivel: 'alerta' },
      ocorrencias && { chave: 'sem_responsavel', rotulo: 'Ocorrências sem responsável', detalhe: 'Abertas e sem ninguém atribuído.', total: pendencia('ocorrencias', 'sem_responsavel', ocorrencias), href: `/r/ocorrencias?${q({ pendencia: 'sem_responsavel' })}`, nivel: 'alerta' },
      produtosPendentes && { chave: 'produtos', rotulo: 'Produtos do campo por aprovar', detalhe: 'Registados no levantamento, ainda fora do catálogo.', total: produtosPendentes.length, href: `/r/produtos?${q({ status: 'PENDENTE' })}`, nivel: 'info' },
    ].filter((p) => p && p.total > 0);

    const comGps = visitasDia.filter((v) => v.dentro_raio === true || v.dentro_raio === false);
    const rupturas = levDia.filter((l) => SITUACOES_RUPTURA.includes(l.situacao)).length;
    return {
      empresa: { id: empresa, nome: nome('empresas', empresa) },
      dia, hoje, eh_hoje: dia === hoje, dia_semana: diaDaSemana(dia), hora: horaDeLuanda(new Date().toISOString()),
      pulso: {
        em_loja: equipa.filter((e) => e.estado === 'EM_LOJA' || (e.estado === 'FORA_RAIO' && e.visita_aberta)).length,
        sem_inicio: equipa.filter((e) => e.estado === 'SEM_INICIO').length,
        visitas: visitasDia.length,
        previstas: roteiro.length,
        dentro_raio_pct: comGps.length ? Math.round((comGps.filter((v) => v.dentro_raio).length / comGps.length) * 100) : null,
        ruptura_pct: levDia.length ? Math.round((rupturas / levDia.length) * 1000) / 10 : null,
        levantamentos: levDia.length,
      },
      pendencias,
      equipa,
    };
  }

  return { inicioSupervisor };
}
