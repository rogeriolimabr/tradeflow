// Relatório de execução (TradeFlow Principal): visitas, GPS, rupturas, ocorrências, ponto e vendas QUERO
// num intervalo de datas. Só leitura: tudo é calculado dos registos (nada guardado em duplicado).
import { ErroHttp, ehErroHttp } from '../../../nucleo/servidor/http.ts';
import { SITUACOES_RUPTURA, STATUS_FECHADOS } from '../opcoes.js';
import { veEquipa, dataDeLuanda } from '../regras.js';
import { pode } from '../../../nucleo/permissoes.ts';

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const pct = (parte, todo) => (todo ? Math.round((parte / todo) * 1000) / 10 : null);
const media = (lista) => (lista.length ? Math.round(lista.reduce((s, x) => s + x, 0) / lista.length) : null);

export function criarRelatorio({ store, registros }) {
  function lista(usuario, recurso, filtros) {
    try {
      return registros.filtrar(usuario, recurso, filtros);
    } catch (e) {
      if (ehErroHttp(e) && e.status === 403) return [];
      throw e;
    }
  }

  function relatorio(usuario, consulta = {}) {
    if (!veEquipa((a, c) => pode(usuario, a, c))) throw new ErroHttp(403, 'O relatório de execução é para supervisores, gestores e clientes.');
    const ate = DIA.test(consulta.ate ?? '') ? consulta.ate : dataDeLuanda();
    const de = DIA.test(consulta.de ?? '') ? consulta.de : new Date(Date.parse(`${ate}T12:00:00Z`) - 29 * 864e5).toISOString().slice(0, 10);
    if (de > ate) throw new ErroHttp(422, 'A data inicial é depois da final.');
    const base = consulta.empresa_id ? { empresa_id: consulta.empresa_id } : {};
    const noPeriodo = (r) => r.data >= de && r.data <= ate;
    const nome = (recurso, id) => (id ? registros.titulo(recurso, store.obter(recurso, id)) : '(sem registo)');

    const visitas = lista(usuario, 'visitas', base).filter(noPeriodo);
    const levantamentos = lista(usuario, 'levantamentos', base).filter(noPeriodo);
    const ponto = lista(usuario, 'ponto', { ...base, anulado: 'false' }).filter(noPeriodo);
    const ocorrencias = lista(usuario, 'ocorrencias', base);
    const comGps = visitas.filter((v) => v.dentro_raio !== null && v.dentro_raio !== undefined);
    const rupturas = levantamentos.filter((l) => SITUACOES_RUPTURA.includes(l.situacao));

    const agrupar = (itens, chave) => {
      const m = new Map();
      for (const i of itens) { const k = i[chave] ?? null; m.set(k, [...(m.get(k) ?? []), i]); }
      return m;
    };
    const visitasPorLoja = agrupar(visitas, 'loja_id');
    const levPorLoja = agrupar(levantamentos, 'loja_id');
    const porLoja = [...new Set([...visitasPorLoja.keys(), ...levPorLoja.keys()])].filter(Boolean).map((id) => {
      const lv = levPorLoja.get(id) ?? [];
      return {
        id, nome: nome('lojas', id), visitas: (visitasPorLoja.get(id) ?? []).length, levantamentos: lv.length,
        ruptura_pct: pct(lv.filter((l) => SITUACOES_RUPTURA.includes(l.situacao)).length, lv.length),
      };
    }).sort((a, b) => (b.ruptura_pct ?? -1) - (a.ruptura_pct ?? -1));

    const porPromotor = [...agrupar(visitas, 'colaborador_id').entries()].filter(([id]) => id).map(([id, vs]) => {
      const gps = vs.filter((v) => v.dentro_raio === true || v.dentro_raio === false);
      return {
        id, nome: nome('colaboradores', id), visitas: vs.length, concluidas: vs.filter((v) => v.status === 'CONCLUIDA').length,
        horas: Math.round(vs.reduce((s, v) => s + (v.duracao_minutos ?? 0), 0) / 6) / 10,
        dentro_raio_pct: pct(gps.filter((v) => v.dentro_raio).length, gps.length),
        faltas: ponto.filter((p) => p.colaborador_id === id && p.tipo === 'FALTA').length,
      };
    }).sort((a, b) => b.visitas - a.visitas);

    const dias = [];
    for (let t = Date.parse(`${de}T12:00:00Z`); t <= Date.parse(`${ate}T12:00:00Z`); t += 864e5) dias.push(new Date(t).toISOString().slice(0, 10));
    const vPorDia = agrupar(visitas, 'data');
    const lPorDia = agrupar(levantamentos, 'data');
    const porDia = dias.map((d) => {
      const lv = lPorDia.get(d) ?? [];
      return { dia: d, visitas: (vPorDia.get(d) ?? []).length, ruptura_pct: pct(lv.filter((l) => SITUACOES_RUPTURA.includes(l.situacao)).length, lv.length) };
    });

    const empresas = consulta.empresa_id ? [consulta.empresa_id] : usuario.empresa_id ? [usuario.empresa_id] : null;
    const vendas = store.db.prepare('SELECT empresa_id, dia, pedidos, pedidos_entregues, valor_kz FROM tf_vendas_quero WHERE dia BETWEEN ? AND ?').all(de, ate)
      .filter((v) => !empresas || empresas.includes(v.empresa_id));
    const abertas = ocorrencias.filter((o) => !STATUS_FECHADOS.includes(o.status));

    return {
      de, ate,
      resumo: {
        visitas: visitas.length,
        concluidas: visitas.filter((v) => v.status === 'CONCLUIDA').length,
        sem_checkout: visitas.filter((v) => v.status === 'PENDENTE' || (v.status === 'EM_CURSO' && v.data < ate)).length,
        dentro_raio_pct: pct(comGps.filter((v) => v.dentro_raio).length, comGps.length),
        duracao_media_min: media(visitas.map((v) => v.duracao_minutos).filter((x) => x > 0)),
        levantamentos: levantamentos.length,
        ruptura_pct: pct(rupturas.length, levantamentos.length),
        ocorrencias_abertas: abertas.length,
        ocorrencias_por_validar: abertas.filter((o) => ['EVIDENCIA_ENVIADA', 'EM_VALIDACAO'].includes(o.status)).length,
        faltas: ponto.filter((p) => p.tipo === 'FALTA').length,
        presencas: ponto.filter((p) => p.tipo === 'NORMAL').length,
        pedidos: vendas.reduce((s, v) => s + v.pedidos, 0),
        vendas_kz: vendas.some((v) => v.valor_kz === null) ? null : Math.round(vendas.reduce((s, v) => s + (v.valor_kz ?? 0), 0) * 100) / 100,
      },
      por_dia: porDia,
      por_loja: porLoja.slice(0, 50),
      por_promotor: porPromotor,
      ocorrencias_por_tipo: [...agrupar(abertas, 'tipo').entries()].map(([tipo, l]) => ({ tipo, total: l.length })).sort((a, b) => b.total - a.total),
    };
  }

  return { relatorio };
}
