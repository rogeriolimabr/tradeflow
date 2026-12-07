import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, dataDeLuanda } from '../regras.js';
import { diasParaVencer, estadoPorDias, validarVencimento } from '../vencimentos.ts';

/**
 * Vencimentos (réplica de Vencimento/RegistroVencimentos do Base44): produto com validade registado na loja.
 * Dias e estado são sempre calculados aqui; "resolvido" só a equipa que vê tudo marca.
 */
export const vencimentos = definirRecurso({
  nome: 'vencimentos',
  rotulo: 'Vencimentos',
  singular: 'Vencimento',
  icone: 'checklist',
  campoTitulo: 'produto_nome',
  ordemPadrao: 'data_validade',
  descricao: 'Produtos vencidos ou perto de vencer, registados pela equipa de campo.',
  campos: [
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'produtos', lista: true, filtro: true },
    { nome: 'produto_nome', rotulo: 'Produto (nome)', tipo: 'texto', max: 200, lista: true, busca: true, ajuda: 'Só quando o produto não está no catálogo.' },
    { nome: 'produto_codigo', rotulo: 'Código (EAN)', tipo: 'texto', max: 40 },
    { nome: 'lote', rotulo: 'Lote', tipo: 'texto', max: 60 },
    { nome: 'data_validade', rotulo: 'Data de validade', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0, padrao: 1, lista: true },
    { nome: 'dias_para_vencer', rotulo: 'Dias para vencer', tipo: 'numero', somenteLeitura: true, lista: true, ajuda: 'Calculado a partir da data de validade.' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ok', 'OK', 'verde'), op('atencao_30d', 'Atenção 30 dias', 'amarelo'), op('alerta_15d', 'Alerta 15 dias', 'roxo'), op('vencido', 'Vencido', 'vermelho'), op('resolvido', 'Resolvido', 'cinza')], padrao: 'ok', lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'anotacoes', rotulo: 'Anotações', tipo: 'texto', max: 1000 },
  ],
  escopo: escopoDoColaborador,
  validar: (r) => validarVencimento(r),
  pendencias: [
    { chave: 'vencido', rotulo: 'Vencidos por tratar', teste: (r) => r.status === 'vencido' },
    { chave: 'alerta', rotulo: 'Em alerta (até 30 dias)', teste: (r) => r.status === 'alerta_15d' || r.status === 'atencao_30d' },
  ],
  distribuicoes: [{ titulo: 'Vencimentos por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, pode } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (vazio(final.data_validade)) return; // o validar já reclama
      // Só a equipa marca "resolvido" (ou o reabre); o promotor não decide o estado.
      const pedido = valores.status;
      const marcaResolvido = pedido === 'resolvido' && atual?.status !== 'resolvido';
      if (marcaResolvido && !veEquipa(pode)) erros.status = 'Só a equipa de supervisão marca um vencimento como resolvido.';
      const dias = diasParaVencer(String(final.data_validade), dataDeLuanda());
      valores.dias_para_vencer = dias; final.dias_para_vencer = dias;
      const resolvido = final.status === 'resolvido' && (atual?.status === 'resolvido' || (marcaResolvido && veEquipa(pode)));
      const estado = resolvido ? 'resolvido' : estadoPorDias(dias);
      valores.status = estado; final.status = estado;
    },
  },
});
