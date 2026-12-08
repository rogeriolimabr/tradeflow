import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/permissoes.ts';

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const PTS = { min: 0, max: 1000000 } as const;

/** Pontos de uma venda (regra do plano: 1 ponto por cada N Kz, arredondado para baixo). N nunca é 0. */
export function pontosVenda(vendasKz: number, pesoVendaKz: number): number {
  return pesoVendaKz >= 1 ? Math.floor(Math.max(0, vendasKz) / pesoVendaKz) : 0;
}

/** Plano de incentivo (PlanoIncentivo / PlanoIncentivoPage): regras de pontos do mês de um cliente. Só a gestão cria e altera. */
export const planosIncentivo = definirRecurso({
  nome: 'planos_incentivo',
  rotulo: 'Planos de incentivo',
  singular: 'Plano de incentivo',
  icone: 'alvo',
  campoTitulo: 'titulo',
  ordemPadrao: '-mes',
  descricao: 'Plano mensal de incentivo por cliente: pontos por rubrica, estado e total de prémios.',
  campos: [
    { nome: 'mes', rotulo: 'Mês (AAAA-MM)', tipo: 'texto', obrigatorio: true, max: 7, lista: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'titulo', rotulo: 'Título do plano', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ABERTO', 'Aberto (a correr)', 'azul'), op('FECHADO', 'Fechado', 'cinza')], padrao: 'ABERTO', lista: true, filtro: true },
    { nome: 'pts_visita', rotulo: 'Pontos por visita concluída', tipo: 'inteiro', ...PTS, padrao: 5, secao: 'Pontos' },
    { nome: 'pts_checkin', rotulo: 'Pontos por check-in', tipo: 'inteiro', ...PTS, padrao: 5, secao: 'Pontos' },
    { nome: 'pts_foto', rotulo: 'Pontos por foto válida', tipo: 'inteiro', ...PTS, padrao: 2, secao: 'Pontos' },
    { nome: 'pts_ponto_extra', rotulo: 'Pontos por ponto extra confirmado', tipo: 'inteiro', ...PTS, padrao: 10, secao: 'Pontos' },
    { nome: 'pts_ocorrencia_foto', rotulo: 'Pontos por ocorrência com foto', tipo: 'inteiro', ...PTS, padrao: 10, secao: 'Pontos' },
    { nome: 'pts_assiduidade_max', rotulo: 'Pontos máximos de assiduidade', tipo: 'inteiro', ...PTS, padrao: 20, secao: 'Pontos' },
    { nome: 'pts_post_rede', rotulo: 'Pontos por publicação aprovada', tipo: 'inteiro', ...PTS, padrao: 3, secao: 'Pontos' },
    { nome: 'desconto_erro', rotulo: 'Desconto por erro de preenchimento (pontos)', tipo: 'inteiro', ...PTS, padrao: 10, secao: 'Pontos' },
    { nome: 'peso_venda_kz', rotulo: 'Kz por ponto de venda', tipo: 'inteiro', min: 1, max: 100000000000, padrao: 1000, secao: 'Pontos' },
    { nome: 'dias_previstos', rotulo: 'Dias previstos no mês (assiduidade)', tipo: 'inteiro', min: 1, max: 31, padrao: 26, secao: 'Pontos' },
    { nome: 'total_kz', rotulo: 'Total de prémios (Kz)', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'fechado_em', rotulo: 'Fechado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'fechado_por', rotulo: 'Fechado por', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'fechado_por_id', rotulo: 'ID de quem fechou', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 1000 },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 200, oculto: true },
  ],
  unicos: [['chave_unica']],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, usuario, servicos } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (!MES.test(String(final.mes ?? ''))) erros.mes = 'Use o formato AAAA-MM (mês de 01 a 12).';
      if (atual) {
        for (const k of ['mes', 'cliente_id'] as const) {
          if (k in valores && (valores[k] ?? '') !== (atual[k] ?? '')) erros[k] = 'Mês e cliente não mudam; crie outro plano.';
        }
        fixar('mes', String(atual.mes)); fixar('cliente_id', String(atual.cliente_id));
        // Plano fechado = resultado congelado: nada muda e não reabre.
        if (atual.status === 'FECHADO') {
          for (const k of Object.keys(valores)) {
            if (k === 'mes' || k === 'cliente_id') continue;
            if ((valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'Plano fechado: o resultado está congelado.';
          }
        }
      }
      if (!vazio(final.cliente_id) && !ehAdmin(usuario) && final.cliente_id !== usuario.empresa_id) erros.cliente_id = 'Só pode lançar planos da sua própria empresa.';
      // Um plano por cliente e mês.
      fixar('chave_unica', `${final.mes}|${final.cliente_id}`);
      // O nome do cliente vem do cadastro.
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('empresas', String(final.cliente_id));
      fixar('cliente_nome', String(cliente?.nome ?? ''));
      // Total de prémios: só do servidor, somando os prémios do plano (em Kz inteiros).
      const premios = atual ? servicos.registros.filtrar(usuario, 'premios_incentivo', { plano_id: atual.id }) : [];
      const total = premios.reduce((s, p) => s + (Number(p.valor_kz) || 0), 0);
      fixar('total_kz', total);
      // Fecho: o servidor carimba quem e quando; fora do fecho estes campos ficam vazios.
      if (final.status === 'FECHADO') {
        if (!atual || atual.status !== 'FECHADO') { fixar('fechado_em', new Date().toISOString()); fixar('fechado_por', usuario.nome ?? ''); fixar('fechado_por_id', usuario.id); }
        else { fixar('fechado_em', String(atual.fechado_em ?? '')); fixar('fechado_por', String(atual.fechado_por ?? '')); fixar('fechado_por_id', String(atual.fechado_por_id ?? '')); }
      } else { fixar('fechado_em', null); fixar('fechado_por', null); fixar('fechado_por_id', null); }
    },
    antesDeArquivar({ atual, falhar }) {
      if (atual.status === 'FECHADO') falhar(422, 'Plano fechado não se arquiva.');
    },
  },
});

/** Prémio do plano (PremioIncentivo): o promotor vê só os seus; só a gestão cria e altera. */
export const premiosIncentivo = definirRecurso({
  nome: 'premios_incentivo',
  rotulo: 'Prémios de incentivo',
  singular: 'Prémio de incentivo',
  icone: 'alvo',
  campoTitulo: 'categoria',
  ordemPadrao: 'ordem',
  descricao: 'Prémios de cada plano mensal: posição, promotor, valor em Kz e kit.',
  campos: [
    { nome: 'plano_id', rotulo: 'Plano', tipo: 'ref', ref: 'planos_incentivo', obrigatorio: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente (do plano)', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'mes', rotulo: 'Mês', tipo: 'texto', somenteLeitura: true, max: 7, lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'enum', opcoes: [op('PROMOTOR_PROATIVO', 'Promotor proativo'), op('PONTUALIDADE', 'Pontualidade'), op('PREMIO_ESPECIAL', 'Prémio especial')], padrao: 'PROMOTOR_PROATIVO', lista: true, filtro: true },
    { nome: 'posicao', rotulo: 'Posição (1, 2, 3)', tipo: 'inteiro', min: 1, max: 999, lista: true },
    { nome: 'promotor_nome', rotulo: 'Promotor', tipo: 'texto', max: 120, lista: true },
    { nome: 'promotor_user_id', rotulo: 'ID do promotor', tipo: 'texto', max: 80, oculto: true },
    { nome: 'valor_kz', rotulo: 'Valor do prémio (Kz)', tipo: 'inteiro', min: 0, max: 100000000000, padrao: 0, lista: true },
    { nome: 'kit', rotulo: 'Kit / benefício', tipo: 'texto', max: 200 },
    { nome: 'detalhe', rotulo: 'Detalhe do prémio', tipo: 'textoLongo', max: 500 },
    { nome: 'mencao_honrosa', rotulo: 'Menção honrosa', tipo: 'booleano', padrao: false },
    { nome: 'is_coletivo', rotulo: 'Prémio coletivo (equipa)', tipo: 'booleano', padrao: false },
    { nome: 'atribuido', rotulo: 'Atribuído', tipo: 'booleano', padrao: false, lista: true },
    { nome: 'score_total', rotulo: 'Score total (snapshot)', tipo: 'inteiro', min: 0, max: 100000000, padrao: 0 },
    { nome: 'ordem', rotulo: 'Ordem de exibição', tipo: 'inteiro', min: 0, max: 100000, padrao: 0 },
  ],
  // Gestão e cliente veem todos os prémios; o promotor só os seus.
  escopo: (registro, { usuario, pode }) => pode('ver_todos', 'premios_incentivo') || registro.promotor_user_id === usuario.id,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'plano_id' in valores && valores.plano_id !== atual.plano_id) erros.plano_id = 'O plano do prémio não muda.';
      const plano = vazio(final.plano_id) ? null : servicos.store.obter('planos_incentivo', String(final.plano_id));
      if (!plano) erros.plano_id = erros.plano_id ?? 'Plano inexistente.';
      else {
        if (plano.status === 'FECHADO') erros.plano_id = 'Plano fechado: os prémios estão congelados.';
        // Cliente, nome e mês vêm do plano.
        fixar('cliente_id', String(plano.cliente_id)); fixar('cliente_nome', String(plano.cliente_nome ?? '')); fixar('mes', String(plano.mes));
      }
      // Prémio coletivo é da equipa: sem posição nem promotor.
      if (final.is_coletivo === true) {
        if (!vazio(final.posicao) || !vazio(final.promotor_user_id)) erros.is_coletivo = 'Prémio coletivo não tem posição nem promotor.';
        fixar('posicao', null); fixar('promotor_user_id', null); fixar('promotor_nome', null);
      } else if (final.atribuido === true && vazio(final.promotor_user_id)) erros.atribuido = 'Para atribuir, indique o promotor.';
    },
    antesDeArquivar({ atual, falhar, servicos }) {
      const plano = servicos.store.obter('planos_incentivo', String(atual.plano_id));
      if (plano?.status === 'FECHADO') falhar(422, 'Plano fechado: os prémios estão congelados.');
    },
    // O total do plano é refeito pelo servidor sempre que um prémio muda.
    depois(ctx) {
      const id = String(ctx.registro.plano_id ?? '');
      if (id && ['criar', 'editar', 'arquivar', 'restaurar', 'excluir'].includes(ctx.acao)) ctx.servicos.registros.atualizar(ctx.usuario, 'planos_incentivo', id, {}, { porServico: true });
    },
  },
});
