import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { alertasDaVisita, erroCorrigirContagem, motivoIncompleto, pontosDaVisita, resumirVisita, saudeLoja, validarRelatorioVisita, VERSAO_RELATORIO, type LinhaVisita } from '../estoque-loja.ts';

const TIPOS = [op('ROTINA', 'Rotina', 'azul'), op('REPOSICAO', 'Reposição', 'amarelo'), op('AUDITORIA', 'Auditoria', 'roxo')];
const ESTADOS = [op('ENVIADO', 'Enviada', 'cinza'), op('CONCLUIDO', 'Concluída', 'verde'), op('VALIDADO', 'Validada', 'azul')];
const ORIGENS = [op('CAMARA', 'Câmara', 'verde'), op('GALERIA', 'Galeria (a validar)', 'amarelo')];

const dias = (de: string, ate: string): number | null => {
  const a = Date.parse(`${de}T00:00:00Z`); const b = Date.parse(`${ate}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.round((b - a) / 86400000)) : null;
};
// tipo-unknown: valor lido de um registo genérico, validado antes de usar
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Resumo da visita à loja (réplica de VisitaLoja do Base44). Os totais vêm dos itens de stock do mesmo dia, ação, loja e promotora
 * (`estoque_loja_itens`): stock, rutura, cobertura, índice de saúde, alertas e pontos são calculados no servidor. Fechar (CONCLUIDO) só
 * com o relatório obrigatório cumprido; só a supervisão valida. Ação, promotora, dia e hora são do servidor; não se arquiva.
 */
export const visitasLoja = definirRecurso({
  nome: 'visitas_loja',
  rotulo: 'Resumo das visitas',
  singular: 'Resumo da visita',
  icone: 'visita',
  campoTitulo: 'ponto',
  ordemPadrao: '-data',
  descricao: 'Fecho da visita à loja: relatório obrigatório, índice de saúde, alertas e pontos.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'ponto', rotulo: 'Loja', tipo: 'texto', max: 120, obrigatorio: true, lista: true, busca: true, filtro: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true, somenteLeitura: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 5, somenteLeitura: true },
    { nome: 'tipo_visita', rotulo: 'Tipo de visita', tipo: 'enum', opcoes: TIPOS, padrao: 'ROTINA', filtro: true },
    { nome: 'trafego_estimado', rotulo: 'Tráfego estimado', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'abordagens', rotulo: 'Abordagens', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'clientes_novos', rotulo: 'Clientes novos', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'vendas_unidades', rotulo: 'Vendas (unidades)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'vendas_valor', rotulo: 'Vendas (Kz)', tipo: 'moeda', min: 0, padrao: 0 },
    { nome: 'devolucoes_unidades', rotulo: 'Devoluções (unidades)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'frente_loja_score', rotulo: 'Frente de loja (0–5)', tipo: 'numero', min: 0, max: 5, padrao: 3 },
    { nome: 'material_pdv_ok', rotulo: 'Material de PDV em ordem', tipo: 'booleano', padrao: true },
    { nome: 'concorrente_presente', rotulo: 'Concorrente presente', tipo: 'booleano', padrao: false },
    { nome: 'stock_total', rotulo: 'Stock total', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'itens_em_rutura', rotulo: 'Itens em rutura', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'cobertura_dias', rotulo: 'Cobertura (dias)', tipo: 'numero', somenteLeitura: true },
    { nome: 'indice_saude', rotulo: 'Índice de saúde', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 600 },
    { nome: 'justificacao_sem_sortido', rotulo: 'Justificação (loja sem sortido)', tipo: 'texto', max: 600 },
    { nome: 'foto_uri', rotulo: 'Foto da loja', tipo: 'texto', max: 500 },
    { nome: 'origem_foto', rotulo: 'Origem da foto', tipo: 'enum', opcoes: ORIGENS, padrao: 'CAMARA' },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: ESTADOS, padrao: 'ENVIADO', lista: true, filtro: true },
    { nome: 'relatorio_completo', rotulo: 'Relatório completo', tipo: 'booleano', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'relatorio_incompleto_motivo', rotulo: 'O que falta no relatório', tipo: 'texto', max: 600, somenteLeitura: true },
    { nome: 'versao_relatorio', rotulo: 'Versão do relatório', tipo: 'texto', max: 10, somenteLeitura: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos ganhos', tipo: 'inteiro', min: 0, somenteLeitura: true },
    { nome: 'alertas', rotulo: 'Alertas', tipo: 'texto', max: 600, somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of ['acao_id', 'colaborador_id', 'ponto']) if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Não se altera depois de criado.'; return; }
        const fora = erroCorrigirContagem({ veEquipa: veEquipa(pode), dataContagem: String(atual.data ?? ''), hoje: dataDeLuanda() });
        if (fora) { erros.data = fora; return; }
        if (!veEquipa(pode) && atual.status === 'VALIDADO') { erros.status = 'Visita validada: só a supervisão altera.'; return; }
      } else {
        const e = fixarColaborador(ctx);
        if (e) { erros.colaborador_id = e; return; }
        fixar('data', dataDeLuanda());
        fixar('hora', new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).slice(0, 5));
      }
      if (final.status === 'VALIDADO' && !veEquipa(pode)) { erros.status = 'Só a supervisão valida a visita.'; return; }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      fixar('acao_nome', String(acao.nome ?? ''));
      fixar('ponto', String(final.ponto).trim());
      const dia = String(final.data);
      // Itens de stock lidos nesta loja, neste dia, pela mesma promotora.
      const itens: LinhaVisita[] = servicos.registros
        .filtrar(usuario, 'estoque_loja_itens', { acao_id: String(final.acao_id), ponto: String(final.ponto), data: dia })
        .filter((i) => !final.colaborador_id || !i.colaborador_id || i.colaborador_id === final.colaborador_id)
        .map((i) => ({
          produto_nome: String(i.produto_nome ?? ''), categoria: i.categoria ? String(i.categoria) : null,
          estoque_qtd: i.estoque_qtd === null || i.estoque_qtd === undefined ? null : num(i.estoque_qtd),
          frente_unidades: num(i.frente_unidades), armazem_unidades: num(i.armazem_unidades), stock_unidades: num(i.stock_unidades),
          rutura: i.rutura === true, validade: i.validade ? String(i.validade) : null, vendas_unidades: num(i.vendas_unidades),
          pvp_praticado: num(i.pvp_praticado), pvp_referencia: num(i.pvp_referencia), frente_facas: num(i.frente_facas),
        }));
      const rel = validarRelatorioVisita({ itens, temFoto: String(final.foto_uri ?? '').trim().length > 0, justificacao: String(final.justificacao_sem_sortido ?? ''), exigeValidade: acao.exige_validade_lacteos === true || acao.exige_validade_lacteos === 1 });
      if (final.status !== 'ENVIADO' && !rel.ok) { erros.status = rel.faltam[0]?.mensagem ?? 'Relatório incompleto.'; return; }
      const anterior = servicos.registros
        .filtrar(usuario, 'visitas_loja', { acao_id: String(final.acao_id), ponto: String(final.ponto) })
        .filter((v) => v.id !== atual?.id && String(v.data) < dia)
        .sort((a, b) => String(b.data).localeCompare(String(a.data)))[0];
      const r = resumirVisita(itens, (v) => dias(dia, v));
      fixar('stock_total', r.stockTotal); fixar('itens_em_rutura', r.itensEmRutura); fixar('cobertura_dias', r.cobertura);
      fixar('indice_saude', saudeLoja({
        itensTotal: itens.length, itensRutura: r.itensEmRutura, frente: num(final.frente_loja_score) || r.frenteMedia, precoOk: r.precoOk,
        materialOk: final.material_pdv_ok !== false, concorrente: final.concorrente_presente === true, diasSemVisita: anterior ? dias(String(anterior.data), dia) : null,
      }));
      if (!num(final.vendas_unidades)) fixar('vendas_unidades', itens.reduce((s, i) => s + i.vendas_unidades, 0));
      fixar('relatorio_completo', rel.ok);
      fixar('relatorio_incompleto_motivo', rel.ok ? '' : motivoIncompleto(rel.faltam));
      fixar('versao_relatorio', VERSAO_RELATORIO);
      fixar('pontos_ganhos', pontosDaVisita(itens.length, String(final.foto_uri ?? '').trim().length > 0));
      fixar('alertas', alertasDaVisita(r).map((a) => `${a.severidade}: ${a.titulo}`).join(' | '));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'O resumo de uma visita não se arquiva.'); },
  },
});
