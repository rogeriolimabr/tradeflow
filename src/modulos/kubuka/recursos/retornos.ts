import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { ESTADOS_ALERTA_ABERTO } from '../ruptura.ts';
import { CONDICOES_INSPECAO, planearInspecao, planearLiberacao, planearRececao, validarAtribuicaoTransporte, type Obrigacao, type Resultado } from '../retorno-mercadoria.ts';

const ABERTOS: readonly string[] = ESTADOS_ALERTA_ABERTO;
// tipo-unknown: valor de campo, de qualquer tipo
const num = (v: unknown): number => Number(v) || 0;
// tipo-unknown: registo lido da base, de qualquer tipo
type Linha = Record<string, unknown>;
const CALCULADOS = ['status', 'quantidade_recebida', 'quantidade_disponibilizada_un', 'quantidade_retida_un', 'quantidade_liberada_un', 'condicao', 'responsabilidade_status', 'responsavel_user_id', 'condicao_inspecionada', 'quantidade_conforme_inspecionada', 'inspecionada_em', 'inspetor_user_id'];
const FUNCAO: Record<string, string> = { admin: 'ADMIN', gestor: 'GESTOR', supervisor: 'SUPERVISOR' };

const obrigacaoDe = (r: Linha): Obrigacao => ({
  status: String(r.status ?? 'PENDENTE'), quantidade: num(r.quantidade), quantidade_recebida: num(r.quantidade_recebida),
  quantidade_retida_un: num(r.quantidade_retida_un), quantidade_disponibilizada_un: num(r.quantidade_disponibilizada_un),
  quantidade_liberada_un: num(r.quantidade_liberada_un), quantidade_conforme_inspecionada: num(r.quantidade_conforme_inspecionada),
  condicao: r.condicao == null ? null : String(r.condicao), condicao_inspecionada: r.condicao_inspecionada == null ? null : String(r.condicao_inspecionada),
  inspecionada_em: r.inspecionada_em == null ? null : String(r.inspecionada_em), inspetor_user_id: r.inspetor_user_id == null ? null : String(r.inspetor_user_id),
  responsavel_user_id: r.responsavel_user_id == null ? null : String(r.responsavel_user_id), ambiente: String(r.ambiente ?? 'real'),
});

function ouFalhar<T>(r: Resultado<T>): T {
  if (!r.ok) throw Object.assign(new Error(r.erro), { status: r.codigo });
  return r.valor;
}

/**
 * Retorno de mercadoria recusada à porta (réplica de RetornoMercadoria/entregaOlive): receber (sem dupla receção, só o conforme
 * fica disponível, o resto retido e com alerta de quarentena) e inspecionar (perfil armazém/supervisão/gestão). As quantidades
 * e o estado são só do servidor; a quantidade e as condições a aplicar gravam-se antes de cada ação. Não se arquiva.
 */
export const kubukaRetornos = definirRecurso({
  nome: 'kubuka_retornos',
  rotulo: 'Retornos de mercadoria',
  singular: 'Retorno',
  icone: 'carrinho',
  campoTitulo: 'entrega_id',
  ordemPadrao: '-criado_em',
  descricao: 'Mercadoria recusada que volta ao armazém: receber, inspecionar e reter o que não está conforme.',
  campos: [
    { nome: 'entrega_id', rotulo: 'Entrega', tipo: 'ref', ref: 'kubuka_entregas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', ajuda: 'Obrigatório se a entrega tem mais de um produto; senão vem da entrega.', lista: true },
    { nome: 'quantidade', rotulo: 'Quantidade a devolver', tipo: 'numero', min: 0.01, max: 1000000, obrigatorio: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('RECEBIDA_PARCIAL', 'Recebida em parte', 'azul'), op('RECEBIDA', 'Recebida', 'verde'), op('ANULADA', 'Anulada', 'cinza')], somenteLeitura: true, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'ambiente', rotulo: 'Ambiente', tipo: 'enum', opcoes: [op('real', 'Real', 'verde'), op('teste', 'Teste', 'cinza')], padrao: 'real', filtro: true },
    { nome: 'rececao_quantidade', rotulo: 'Quantidade que chegou', tipo: 'numero', min: 0.01, max: 1000000, ajuda: 'Grave antes de «Receber».' },
    { nome: 'rececao_condicao', rotulo: 'Condição à chegada', tipo: 'enum', opcoes: [op('CONFORME', 'Conforme', 'verde'), op('DANIFICADA', 'Danificada', 'vermelho'), op('NAO_CONFERIDA', 'Não conferida', 'amarelo')], ajuda: 'Grave antes de «Receber».' },
    { nome: 'quantidade_recebida', rotulo: 'Recebida', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'quantidade_disponibilizada_un', rotulo: 'Disponível', tipo: 'numero', somenteLeitura: true },
    { nome: 'quantidade_retida_un', rotulo: 'Retida', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'quantidade_liberada_un', rotulo: 'Libertada', tipo: 'numero', somenteLeitura: true },
    { nome: 'condicao', rotulo: 'Condição', tipo: 'texto', somenteLeitura: true, max: 20 },
    { nome: 'responsabilidade_status', rotulo: 'Responsável pelo transporte', tipo: 'enum', opcoes: [op('ATRIBUIDA', 'Atribuída', 'verde'), op('POR_ATRIBUIR', 'Por atribuir', 'amarelo')], somenteLeitura: true, padrao: 'POR_ATRIBUIR' },
    { nome: 'responsavel_user_id', rotulo: 'Responsável', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'inspecao_condicao', rotulo: 'Condição na inspeção', tipo: 'enum', opcoes: CONDICOES_INSPECAO.map((c) => op(c, c, 'cinza')), ajuda: 'Grave antes de «Inspecionar».' },
    { nome: 'inspecao_conforme', rotulo: 'Quantidade conforme na inspeção', tipo: 'numero', min: 0, max: 1000000, ajuda: 'Grave antes de «Inspecionar».' },
    { nome: 'condicao_inspecionada', rotulo: 'Condição inspecionada', tipo: 'texto', somenteLeitura: true, max: 20 },
    { nome: 'quantidade_conforme_inspecionada', rotulo: 'Conforme inspecionada', tipo: 'numero', somenteLeitura: true },
    { nome: 'inspecionada_em', rotulo: 'Inspecionada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'inspetor_user_id', rotulo: 'Inspetor', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'liberacao_quantidade', rotulo: 'Quantidade a libertar', tipo: 'numero', min: 0.01, max: 1000000, ajuda: 'Grave antes de «Libertar quarentena».' },
    { nome: 'atribuicao_responsavel_id', rotulo: 'Responsável pelo transporte (a atribuir)', tipo: 'texto', max: 80, ajuda: 'Id do utilizador ativo; grave antes de «Atribuir transporte».' },
    { nome: 'atribuicao_motivo', rotulo: 'Motivo da atribuição', tipo: 'texto', max: 300, ajuda: 'Mínimo 5 caracteres; grave antes de «Atribuir transporte».' },
  ],
  distribuicoes: [{ titulo: 'Retornos por estado', campo: 'status' }],
  pendencias: [
    { chave: 'por_receber', rotulo: 'Por receber', teste: (r) => r.status === 'PENDENTE' || r.status === 'RECEBIDA_PARCIAL' },
    { chave: 'retidos', rotulo: 'Com mercadoria retida', teste: (r) => num(r.quantidade_retida_un) > 0 },
  ],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos }) {
      if (atual) {
        for (const k of CALCULADOS) delete valores[k];
        if ('entrega_id' in valores && valores.entrega_id !== atual.entrega_id) erros.entrega_id = 'O retorno não muda de entrega.';
        if ('produto_id' in valores && valores.produto_id !== atual.produto_id) erros.produto_id = 'O retorno não muda de produto.';
        if ('quantidade' in valores && num(valores.quantidade) !== num(atual.quantidade) && atual.status !== 'PENDENTE') erros.quantidade = 'Já houve receção: a quantidade a devolver não muda.';
        return;
      }
      const set = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      set('status', 'PENDENTE');
      for (const k of ['quantidade_recebida', 'quantidade_disponibilizada_un', 'quantidade_retida_un', 'quantidade_liberada_un', 'quantidade_conforme_inspecionada']) set(k, 0);
      for (const k of ['condicao', 'responsavel_user_id', 'condicao_inspecionada', 'inspecionada_em', 'inspetor_user_id']) set(k, null);
      set('responsabilidade_status', 'POR_ATRIBUIR');
      if (final.entrega_id && !servicos.store.obter('kubuka_entregas', String(final.entrega_id))) erros.entrega_id = erros.entrega_id ?? 'Entrega não encontrada.';
      else if (final.entrega_id) {
        // produtos da entrega: o do retorno tem de ser um deles; com um só produto, vem da entrega
        const produtos = new Set(servicos.store.todos('kubuka_entrega_itens').filter((i) => i.entrega_id === final.entrega_id)
          .map((i) => String(servicos.store.obter('quero_pedido_itens', String(i.pedido_item_id))?.produto_id ?? '')).filter(Boolean));
        if (!final.produto_id && produtos.size === 1) set('produto_id', [...produtos][0] ?? null);
        else if (!final.produto_id && produtos.size > 1) erros.produto_id = 'A entrega tem vários produtos: indique o produto.';
        else if (final.produto_id && produtos.size > 0 && !produtos.has(String(final.produto_id))) erros.produto_id = 'O produto não pertence à entrega.';
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um retorno não se arquiva.'); },
  },
  acoes: [
    { chave: 'receber', rotulo: 'Receber mercadoria', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'PENDENTE' || r.status === 'RECEBIDA_PARCIAL',
      confirmar: { titulo: 'Receber a mercadoria?', texto: 'Só o que chega conforme fica disponível; o resto fica retido até à inspeção.', rotulo: 'Receber' },
      executar: ({ registro, usuario, servicos }) => {
        const quantidade = num(registro.rececao_quantidade);
        const condicao = String(registro.rececao_condicao ?? '');
        const plano = ouFalhar(planearRececao(obrigacaoDe(registro), quantidade, condicao));
        const atualizado = servicos.registros.atualizar(usuario, 'kubuka_retornos', String(registro.id), {}, { porServico: true, definir: {
          status: plano.status, quantidade_recebida: plano.quantidade_recebida, quantidade_disponibilizada_un: plano.quantidade_disponibilizada_un,
          quantidade_retida_un: plano.quantidade_retida_un, condicao: plano.condicao, responsabilidade_status: plano.responsabilidade_status,
          rececao_quantidade: null, rececao_condicao: null,
        } });
        if (plano.alerta_quarentena && !servicos.store.todos('kubuka_alertas').some((a) => a.empresa_id === registro.empresa_id && !a.arquivado && a.tipo === 'QUARENTENA_PENDENTE' && a.entidade_id === registro.id && ABERTOS.includes(String(a.status)))) {
          servicos.registros.criar(usuario, 'kubuka_alertas', {
            empresa_id: registro.empresa_id, tipo: 'QUARENTENA_PENDENTE', titulo: 'Mercadoria retida à espera de inspeção', gravidade: 'MEDIA', entidade: 'RetornoMercadoria', entidade_id: registro.id,
          });
        }
        // só o conforme repõe stock: movimento DEVOLUCAO no local de saída da entrega (sem repetir a mesma receção)
        const entrega = servicos.store.obter('kubuka_entregas', String(registro.entrega_id));
        const acrescimo = plano.quantidade_disponibilizada_un - num(registro.quantidade_disponibilizada_un);
        if (acrescimo > 0 && registro.produto_id && entrega?.local_saida_id) {
          servicos.registros.criar(usuario, 'kubuka_movimentos_stock', {
            empresa_id: registro.empresa_id, produto_id: registro.produto_id, local_id: entrega.local_saida_id, tipo: 'DEVOLUCAO', quantidade: acrescimo, motivo: 'Retorno de mercadoria recusada',
          }, { porServico: true, requestId: `RETORNO:${String(registro.id)}:${plano.quantidade_recebida}`, definir: { origem_modulo: 'KUBUKA', origem_tipo: 'kubuka_retornos', origem_id: registro.id } });
        }
        return atualizado;
      } },
    { chave: 'inspecionar', rotulo: 'Inspecionar mercadoria retida', icone: 'acao', permissao: 'editar', visivel: (r) => num(r.quantidade_retida_un) > 0,
      executar: ({ registro, usuario, servicos }) => {
        const funcao = FUNCAO[String(usuario.papel)] ?? '';
        const plano = ouFalhar(planearInspecao(obrigacaoDe(registro), funcao, String(registro.inspecao_condicao ?? ''), num(registro.inspecao_conforme)));
        return servicos.registros.atualizar(usuario, 'kubuka_retornos', String(registro.id), {}, { porServico: true, definir: {
          condicao_inspecionada: plano.condicao_inspecionada, quantidade_conforme_inspecionada: plano.quantidade_conforme_inspecionada,
          inspecionada_em: new Date().toISOString(), inspetor_user_id: usuario.id, inspecao_condicao: null, inspecao_conforme: null,
        } });
      } },
    { chave: 'libertar', rotulo: 'Libertar quarentena', icone: 'acao', permissao: 'editar', visivel: (r) => num(r.quantidade_retida_un) > 0 && num(r.quantidade_conforme_inspecionada) > num(r.quantidade_liberada_un),
      confirmar: { titulo: 'Libertar a mercadoria da quarentena?', texto: 'As unidades conformes inspecionadas entram no stock. Quem inspecionou não pode libertar.', rotulo: 'Libertar' },
      executar: ({ registro, usuario, servicos }) => {
        const funcao = FUNCAO[String(usuario.papel)] ?? '';
        const plano = ouFalhar(planearLiberacao(obrigacaoDe(registro), funcao, usuario.id, [num(registro.liberacao_quantidade)]));
        const atualizado = servicos.registros.atualizar(usuario, 'kubuka_retornos', String(registro.id), {}, { porServico: true, definir: {
          quantidade_retida_un: plano.quantidade_retida_un, quantidade_disponibilizada_un: plano.quantidade_disponibilizada_un,
          quantidade_liberada_un: plano.quantidade_liberada_un, condicao: plano.condicao, liberacao_quantidade: null,
        } });
        // a libertação é a primeira e única entrada destas unidades no livro de stock (a receção retida não criou movimento)
        const entrega = servicos.store.obter('kubuka_entregas', String(registro.entrega_id));
        if (registro.produto_id && entrega?.local_saida_id) {
          servicos.registros.criar(usuario, 'kubuka_movimentos_stock', {
            empresa_id: registro.empresa_id, produto_id: registro.produto_id, local_id: entrega.local_saida_id, tipo: 'DEVOLUCAO', quantidade: plano.liberada, motivo: 'Libertação de quarentena de retorno',
          }, { porServico: true, requestId: `RETORNO-LIB:${String(registro.id)}:${plano.quantidade_liberada_un}`, definir: { origem_modulo: 'KUBUKA', origem_tipo: 'kubuka_retornos', origem_id: registro.id } });
        }
        return atualizado;
      } },
    { chave: 'atribuir_transporte', rotulo: 'Atribuir responsável pelo transporte', icone: 'acao', permissao: 'editar', visivel: (r) => r.status !== 'ANULADA',
      executar: ({ registro, usuario, servicos }) => {
        const funcao = FUNCAO[String(usuario.papel)] ?? '';
        const responsavelId = String(registro.atribuicao_responsavel_id ?? '').trim();
        const responsavel = responsavelId ? servicos.store.obter('usuarios', responsavelId) : null;
        const ativo = !!responsavel && responsavel.empresa_id === registro.empresa_id && responsavel.ativo !== false && !responsavel.arquivado;
        ouFalhar(validarAtribuicaoTransporte(funcao, String(registro.atribuicao_motivo ?? ''), ativo));
        return servicos.registros.atualizar(usuario, 'kubuka_retornos', String(registro.id), {}, { porServico: true, definir: {
          responsavel_user_id: responsavelId, responsabilidade_status: 'ATRIBUIDA', atribuicao_responsavel_id: null, atribuicao_motivo: null,
        } });
      } },
  ],
});
