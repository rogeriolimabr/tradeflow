import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, dataDeLuanda } from '../regras.js';
import {
  validarObrigatorios, gerarRelatorioTexto, cortar, DIFICULDADES,
  MAX_LOJAS_DIA, MAX_PRODUTOS_FALTA, MAX_ENTRADAS, MAX_DIFICULDADES, MAX_TEXTO,
  type Pesquisa, type LojaDia, type ProdutoFalta, type Entrada, type PlanoLoja,
} from '../pesquisa-repositor.ts';

// tipo-unknown: os blocos em lista chegam como texto JSON de fora
function lista(v: unknown): unknown[] {
  if (Array.isArray(v)) return v;
  // tipo-unknown: resultado de JSON.parse, validado logo a seguir
  try { const r: unknown = JSON.parse(String(v ?? '[]')); return Array.isArray(r) ? r : []; } catch { return []; }
}
// tipo-unknown: itens vindos de JSON
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {});
// tipo-unknown: valor vindo de JSON, convertido para texto
const txt = (x: unknown) => String(x ?? '');

/**
 * Pesquisa do repositor/promotor, padrão de 6 blocos (réplica de PesquisaRepositorPadrao /
 * registrarPesquisaRepositor do Base44). Só se cria; só a gestão corrige. Relatório e carimbos são do servidor.
 */
export const pesquisasRepositor = definirRecurso({
  nome: 'pesquisas_repositor',
  rotulo: 'Pesquisas do repositor',
  singular: 'Pesquisa do repositor',
  icone: 'checklist',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Relatório do dia do repositor/promotor em 6 blocos: lojas, o que fez, rupturas, o que entrou, dificuldade e amanhã.',
  campos: [
    { nome: 'operacao_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'timestamp_preenchimento', rotulo: 'Hora real do preenchimento', tipo: 'dataHora' },
    { nome: 'offline', rotulo: 'Registado offline', tipo: 'booleano' },
    { nome: 'colaborador_id', rotulo: 'Repositor / promotor', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'lojas_dia', rotulo: 'Bloco 1 — Lojas do dia (JSON)', tipo: 'textoLongo', max: 20000 },
    { nome: 'fez_reposicao', rotulo: 'Bloco 2 — Reposição feita', tipo: 'booleano' },
    { nome: 'organizou_frente', rotulo: 'Bloco 2 — Frente organizada', tipo: 'booleano' },
    { nome: 'verificou_armazem', rotulo: 'Bloco 2 — Armazém verificado', tipo: 'booleano' },
    { nome: 'qtd_produtos_verificados', rotulo: 'Bloco 2 — Produtos verificados', tipo: 'numero', min: 0 },
    { nome: 'o_que_fiz_obs', rotulo: 'Bloco 2 — Observação', tipo: 'texto', max: MAX_TEXTO },
    { nome: 'ruptura_total_qtd', rotulo: 'Bloco 3 — Ruptura total', tipo: 'numero', min: 0, lista: true },
    { nome: 'abaixo_minimo_qtd', rotulo: 'Bloco 3 — Abaixo do mínimo', tipo: 'numero', min: 0 },
    { nome: 'produtos_falta', rotulo: 'Bloco 3 — Produtos em falta (JSON, até 10)', tipo: 'textoLongo', max: 20000 },
    { nome: 'ruptura_obs', rotulo: 'Bloco 3 — Observação', tipo: 'texto', max: MAX_TEXTO },
    { nome: 'recebeu_mercadoria', rotulo: 'Bloco 4 — Recebeu mercadoria', tipo: 'booleano' },
    { nome: 'entradas', rotulo: 'Bloco 4 — O que entrou (JSON)', tipo: 'textoLongo', max: 20000 },
    { nome: 'dificuldades', rotulo: 'Bloco 5 — Dificuldades (JSON)', tipo: 'textoLongo', max: 2000 },
    { nome: 'dificuldade_descricao', rotulo: 'Bloco 5 — Descrição', tipo: 'texto', max: MAX_TEXTO },
    { nome: 'primeira_acao_amanha', rotulo: 'Bloco 6 — Primeira ação de amanhã', tipo: 'texto', max: MAX_TEXTO },
    { nome: 'loja_prevista', rotulo: 'Bloco 6 — Loja prevista', tipo: 'texto', max: 120 },
    { nome: 'sem_plano', rotulo: 'Sem plano de amanhã', tipo: 'booleano' },
    { nome: 'plano_amanha', rotulo: 'Plano de amanhã (JSON)', tipo: 'textoLongo', max: 20000 },
    { nome: 'escolha_manual', rotulo: 'Loja fora do histórico', tipo: 'booleano', somenteLeitura: true, filtro: true, ajuda: 'A pessoa nunca visitou a primeira loja do dia. Só o servidor decide; a pesquisa não é bloqueada (vai para a fila de confirmação).' },
    { nome: 'relatorio_texto', rotulo: 'Relatório do dia (texto)', tipo: 'textoLongo', somenteLeitura: true, max: 20000 },
  ],
  unicos: [['operacao_id']],
  escopo: escopoDoColaborador,
  pendencias: [
    { chave: 'rupturas', rotulo: 'Com ruptura total', teste: (r) => Number(r.ruptura_total_qtd) > 0 },
    { chave: 'sem_plano', rotulo: 'Sem plano de amanhã', teste: (r) => r.sem_plano === true },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      if (atual) { valores.escolha_manual = atual.escolha_manual === true; final.escolha_manual = valores.escolha_manual; return; } // só a gestão corrige; o relatório não se refaz
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (vazio(final.data)) { valores.data = dataDeLuanda(); final.data = valores.data; }
      if (vazio(final.timestamp_preenchimento)) { valores.timestamp_preenchimento = new Date().toISOString(); final.timestamp_preenchimento = valores.timestamp_preenchimento; }

      const lojas: LojaDia[] = lista(final.lojas_dia).slice(0, MAX_LOJAS_DIA)
        .map((x) => ({ loja_id: txt(obj(x).loja_id), loja_nome: txt(obj(x).loja_nome) })).filter((l) => l.loja_id || l.loja_nome);
      const falta: ProdutoFalta[] = lista(final.produtos_falta).slice(0, MAX_PRODUTOS_FALTA)
        .map((x) => ({ produto_id: txt(obj(x).produto_id), nome: txt(obj(x).nome) }));
      const entradas: Entrada[] = lista(final.entradas).slice(0, MAX_ENTRADAS)
        .map((x) => ({ produto: txt(obj(x).produto), quantidade: Number(obj(x).quantidade) || 0, hora: txt(obj(x).hora), deu_tempo_repor: obj(x).deu_tempo_repor === true }));
      const dificuldades = lista(final.dificuldades).filter((d): d is string => typeof d === 'string').slice(0, MAX_DIFICULDADES);
      if (dificuldades.some((d) => !(DIFICULDADES as readonly string[]).includes(d))) erros.dificuldades = 'Dificuldade desconhecida.';
      const plano: PlanoLoja[] = lista(final.plano_amanha).slice(0, 30)
        .map((x) => ({ loja_id: txt(obj(x).loja_id), loja_nome: txt(obj(x).loja_nome), ordem: Number(obj(x).ordem) || 0 })).filter((l) => l.loja_id || l.loja_nome);

      // Produtos em falta: só os do catálogo da empresa (os que não existem saem, como no Base44).
      // Loja fora do histórico (escolha manual): só na criação, pela primeira loja do dia e pelas visitas anteriores da pessoa.
      const primeira = lojas[0];
      const manual = !!primeira?.loja_id && !servicos.registros.filtrar(usuario, 'visitas', { loja_id: primeira.loja_id, colaborador_id: String(final.colaborador_id ?? '') }).length;
      valores.escolha_manual = manual; final.escolha_manual = manual;
      const validos = falta.filter((p) => {
        if (!p.produto_id) return true;
        const prod = servicos.store.obter('produtos', p.produto_id);
        return !!prod && (!usuario.empresa_id || prod.empresa_id === usuario.empresa_id);
      });
      for (const [k, v] of Object.entries({ lojas_dia: lojas, produtos_falta: validos, entradas, dificuldades, plano_amanha: plano })) {
        valores[k] = JSON.stringify(v); final[k] = valores[k];
      }

      const dados: Pesquisa = {
        autor_nome: usuario.nome, data: String(final.data), lojas_dia: lojas,
        fez_reposicao: final.fez_reposicao === true, organizou_frente: final.organizou_frente === true, verificou_armazem: final.verificou_armazem === true,
        qtd_produtos_verificados: Number(final.qtd_produtos_verificados) || 0, o_que_fiz_obs: cortar(final.o_que_fiz_obs),
        ruptura_total_qtd: Number(final.ruptura_total_qtd) || 0, abaixo_minimo_qtd: Number(final.abaixo_minimo_qtd) || 0, produtos_falta: validos, ruptura_obs: cortar(final.ruptura_obs),
        recebeu_mercadoria: final.recebeu_mercadoria === true, entradas, dificuldades, dificuldade_descricao: cortar(final.dificuldade_descricao),
        primeira_acao_amanha: cortar(final.primeira_acao_amanha), loja_prevista: cortar(final.loja_prevista, 120), sem_plano: final.sem_plano === true, plano_amanha: plano,
      };
      const v = validarObrigatorios(dados);
      if (!v.ok) { erros[v.bloco === 'lojas_dia' ? 'lojas_dia' : v.bloco === 'o_que_fiz' ? 'fez_reposicao' : 'primeira_acao_amanha'] = v.mensagem ?? 'Bloco obrigatório por preencher.'; return; }
      const empresa = usuario.empresa_id ? servicos.store.obter('empresas', String(usuario.empresa_id)) : null;
      const texto = gerarRelatorioTexto(dados, empresa?.nome ? String(empresa.nome) : undefined);
      valores.relatorio_texto = texto; final.relatorio_texto = texto;
    },
    // Loja fora do histórico: entra na fila de confirmação (a pesquisa nunca é bloqueada por isto).
    depois(ctx) {
      if (ctx.acao !== 'criar' || ctx.registro.escolha_manual !== true) return;
      try {
        const primeira = obj(lista(ctx.registro.lojas_dia)[0]);
        ctx.servicos.registros.criar(ctx.usuario, 'atribuicoes_confirmar', { nota: 'Loja da pesquisa fora do histórico habitual. O registo não foi bloqueado.' }, {
          porServico: true,
          definir: { colaborador_id: ctx.registro.colaborador_id, loja_id: txt(primeira.loja_id), loja_nome: txt(primeira.loja_nome), loja_nao_listada: false, modulo: 'PESQUISA', registro_id: ctx.registro.id, data: ctx.registro.data },
        });
      } catch { /* a fila é auxiliar: nunca impede o registo da pesquisa */ }
    },
  },
});
