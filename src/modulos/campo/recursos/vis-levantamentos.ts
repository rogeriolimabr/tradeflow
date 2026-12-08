import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { erroLevantamento, falhaAcessoVis } from '../visibilidade.ts';

const EXPOSICAO = [op('OTIMA', 'Ótima', 'verde'), op('BOA', 'Boa', 'azul'), op('REGULAR', 'Regular', 'amarelo'), op('MA', 'Má', 'vermelho')];
const SO_SERVIDOR = ['usuario_id', 'usuario_nome', 'data_hora', 'loja_id', 'visita_id'];

/**
 * Levantamento de produto na visita de Visibilidade PDV (réplica de Vis_ProdutoLevantamento e visSalvarProdutoLevantamento):
 * exige módulo ativo e vínculo executor; novos registos só com o painel de Produtos e Stock ligado; nome obrigatório; exposição
 * ótima/boa/regular/má; visita do próprio, da mesma empresa e ainda aberta; produto do catálogo da empresa (sem produto_id passa);
 * reenvio com o mesmo operacao_id não duplica (409); autor e hora vêm do servidor.
 */
export const visLevantamentos = definirRecurso({
  nome: 'vis_levantamentos',
  rotulo: 'Levantamentos de visibilidade',
  singular: 'Levantamento de produto',
  icone: 'visita',
  campoTitulo: 'nome_produto',
  ordemPadrao: '-data_hora',
  descricao: 'Produtos observados na loja durante a visita de merchandising: prateleira, stock, ruptura, preço, frentes e exposição.',
  campos: [
    { nome: 'operacao_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 100, oculto: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'vis_visitas', obrigatorio: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'produtos', filtro: true },
    { nome: 'nome_produto', rotulo: 'Nome do produto', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'sku', rotulo: 'SKU', tipo: 'texto', max: 60 },
    { nome: 'ean', rotulo: 'EAN', tipo: 'texto', max: 20 },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 80 },
    { nome: 'quantidade_prateleira', rotulo: 'Quantidade na prateleira', tipo: 'numero', min: 0, lista: true },
    { nome: 'quantidade_estoque', rotulo: 'Quantidade em stock', tipo: 'numero', min: 0 },
    { nome: 'em_ruptura', rotulo: 'Em ruptura', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'preco_observado', rotulo: 'Preço observado (Kz)', tipo: 'moeda', min: 0 },
    { nome: 'frentes', rotulo: 'Frentes', tipo: 'inteiro', min: 0 },
    { nome: 'exposicao', rotulo: 'Exposição', tipo: 'enum', opcoes: EXPOSICAO, lista: true, filtro: true },
    { nome: 'foto', rotulo: 'Foto', tipo: 'imagem' },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'textoLongo' },
    { nome: 'usuario_id', rotulo: 'Registado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'usuario_nome', rotulo: 'Nome de quem registou', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'data_hora', rotulo: 'Registado em', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  unicos: [['operacao_id']],
  escopo: (registro, { usuario, pode }) => veEquipa(pode) || registro.usuario_id === usuario.id,
  pendencias: [{ chave: 'rupturas', rotulo: 'Em ruptura', teste: (r) => r.em_ruptura === true }],
  distribuicoes: [{ titulo: 'Levantamentos por exposição', campo: 'exposicao' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) {
        // Atualizar (idempotência offline do Base44): a ligação à visita e o autor não mudam.
        for (const k of SO_SERVIDOR) pondo(k, (atual[k] ?? null) as Valor);
        return;
      }
      const falhaDados = erroLevantamento({ nome: final.nome_produto, exposicao: final.exposicao });
      if (falhaDados) { erros[falhaDados.campo] = falhaDados.mensagem; return; }
      const empresa = String(usuario.empresa_id ?? '');
      const configs = servicos.store.todos('vis_config_empresa').filter((r) => !r.arquivado && r.empresa_id === empresa);
      const falha = falhaAcessoVis(configs, servicos.store.todos('vis_membros').filter((r) => !r.arquivado && r.empresa_id === empresa && r.usuario_id === usuario.id && r.ativo === true));
      if (falha === 'modulo') { erros.visita_id = 'Módulo não ativo.'; return; }
      if (falha === 'permissao') { erros.visita_id = 'Sem permissão.'; return; }
      if (configs[0]?.produtos_stock_ativo !== true) { erros.visita_id = 'Registo de produtos desativado para esta empresa.'; return; }
      // A visita tem de ser do próprio, da mesma empresa e continuar aberta (sem check-out).
      let visita: Record<string, unknown> | null = null; // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      try { visita = servicos.registros.obterNoEscopo(usuario, 'vis_visitas', String(final.visita_id)) as Record<string, unknown>; } catch { /* abaixo */ } // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      if (!visita || visita.empresa_id !== empresa || !usuario.colaborador_id || visita.colaborador_id !== usuario.colaborador_id) { erros.visita_id = 'Visita não encontrada.'; return; }
      if (!vazio(visita.checkout_em)) { erros.visita_id = 'Visita já encerrada (check-out feito).'; return; }
      if (visita.loja_id !== final.loja_id) { erros.loja_id = 'A loja não é a da visita.'; return; }
      // Produto do catálogo: tem de existir e ser da empresa (sem produto_id passa, como no Base44).
      if (!vazio(final.produto_id)) {
        const prod = servicos.store.obter('produtos', String(final.produto_id));
        if (!prod || prod.empresa_id !== empresa) { erros.produto_id = 'Produto não encontrado no catálogo.'; return; }
      }
      pondo('nome_produto', String(final.nome_produto).trim());
      pondo('usuario_id', usuario.id); pondo('usuario_nome', usuario.nome ?? null); pondo('data_hora', new Date().toISOString());
    },
  },
});
