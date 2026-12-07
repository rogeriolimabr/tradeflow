import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, dataDeLuanda } from '../regras.js';
import { conquistaSemProva } from '../reabastecimento.ts';

/**
 * Reabastecimento e conquista de espaço (réplica de Reabastecimento/ReabastecimentoPanel do Base44):
 * uma linha por produto reposto. Data e hora são carimbadas aqui; reenviar (client_id) não duplica.
 */
export const reabastecimentos = definirRecurso({
  nome: 'reabastecimentos',
  rotulo: 'Reabastecimentos',
  singular: 'Reabastecimento',
  icone: 'checklist',
  campoTitulo: 'produto_id',
  ordemPadrao: '-criado_em',
  descricao: 'Reposição de stock na prateleira e conquista de espaço na gôndola, por produto e visita.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 5, somenteLeitura: true },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo_operacao', rotulo: 'Tipo de operação', tipo: 'enum', opcoes: [op('REABASTECIMENTO', 'Reabastecimento', 'verde'), op('CONQUISTA_ESPACO', 'Conquista de espaço', 'azul')], padrao: 'REABASTECIMENTO', lista: true, filtro: true },
    { nome: 'tipo_registro', rotulo: 'Como foi registado', tipo: 'enum', opcoes: [op('MANUAL', 'Manual', 'cinza'), op('BARRAS', 'Código de barras', 'cinza')], padrao: 'MANUAL' },
    { nome: 'quantidade_reposta', rotulo: 'Quantidade reposta', tipo: 'numero', min: 0, obrigatorio: true, lista: true },
    { nome: 'estoque_total', rotulo: 'Stock total na loja', tipo: 'numero', min: 0, max: 500, ajuda: 'Máximo 500. Vazio = não medido.' },
    { nome: 'frente_gondola', rotulo: 'Frentes de gôndola', tipo: 'numero', min: 0, max: 500 },
    { nome: 'prateleiras', rotulo: 'Prateleiras', tipo: 'numero', min: 0, max: 500 },
    { nome: 'foto_antes', rotulo: 'Foto antes', tipo: 'imagem', secao: 'Conquista de espaço' },
    { nome: 'foto_depois', rotulo: 'Foto depois', tipo: 'imagem', secao: 'Conquista de espaço' },
    { nome: 'conquista_confirmada', rotulo: 'Conquista confirmada', tipo: 'booleano', secao: 'Conquista de espaço', ajuda: 'Vazio = por confirmar.' },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 500 },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id']],
  escopo: escopoDoColaborador,
  validar(r) {
    const erros: Record<string, string> = {};
    if (!(Number(r.quantidade_reposta) > 0)) erros.quantidade_reposta = 'Insira a quantidade reposta (maior que zero).';
    return erros;
  },
  pendencias: [
    { chave: 'conquista_sem_prova', rotulo: 'Conquista sem fotos antes/depois', teste: (r) => conquistaSemProva(r) },
    { chave: 'conquista_por_confirmar', rotulo: 'Conquista por confirmar', teste: (r) => r.tipo_operacao === 'CONQUISTA_ESPACO' && (r.conquista_confirmada === null || r.conquista_confirmada === undefined) },
  ],
  distribuicoes: [{ titulo: 'Operações', campo: 'tipo_operacao' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      // O produto da linha não muda: para corrigir o produto, arquiva-se e regista-se de novo.
      if (atual && 'produto_id' in valores && valores.produto_id !== atual.produto_id) erros.produto_id = 'O produto não se altera. Arquive esta linha e registe de novo.';
      // Data e hora vêm do servidor, nunca do telemóvel.
      if (atual) { valores.data = atual.data; final.data = atual.data; valores.hora = atual.hora ?? null; final.hora = atual.hora ?? null; }
      else {
        const agora = new Date(Date.now() + 3600000).toISOString();
        valores.data = dataDeLuanda(); final.data = valores.data;
        valores.hora = agora.slice(11, 16); final.hora = valores.hora;
      }
      // Só a conquista de espaço tem confirmação; na reposição fica sempre vazio.
      if (final.tipo_operacao !== 'CONQUISTA_ESPACO') { valores.conquista_confirmada = null; final.conquista_confirmada = null; }
      // Com visita, a loja e o colaborador vêm dela; sem visita, a loja é obrigatória.
      if (!vazio(final.visita_id) && !erros.visita_id) {
        try {
          const visita = servicos.registros.obterNoEscopo(usuario, 'visitas', String(final.visita_id));
          for (const k of ['loja_id', 'colaborador_id']) { valores[k] = visita[k] ?? null; final[k] = valores[k]; }
        } catch { erros.visita_id = 'Visita inexistente ou de outra pessoa.'; }
      } else if (vazio(final.loja_id)) erros.loja_id = 'Escolha a loja (ou a visita).';
    },
  },
});
