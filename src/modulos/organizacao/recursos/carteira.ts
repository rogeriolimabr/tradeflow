import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { carteiraInicial } from '../carteira.ts';

const KZ = { min: 0, max: 100000000000 } as const;

/**
 * Carteira pré-paga do cliente (réplica de Wallet do Base44): global e só do admin (RLS do Base44 só deixa o admin criar e alterar).
 * Uma por cliente. Saldo, taxa, dias e estado só o servidor muda (recargas e débitos diários, T33c); o saldo pode ser negativo (devedor).
 */
export const carteirasCliente = definirRecurso({
  nome: 'carteiras_cliente',
  rotulo: 'Carteiras',
  singular: 'Carteira',
  icone: 'contrato',
  campoTitulo: 'cliente_nome',
  ordemPadrao: 'cliente_nome',
  porEmpresa: false,
  descricao: 'Saldo pré-pago do cliente: recargas somam, o débito diário desconta a mensalidade ÷ 30.',
  campos: [
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'saldo_kz', rotulo: 'Saldo (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ativo', 'Ativo', 'verde'), op('aviso', 'Aviso', 'amarelo'), op('bloqueado', 'Bloqueado', 'vermelho')], padrao: 'bloqueado', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'dias_restantes', rotulo: 'Dias restantes', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'taxa_diaria_kz', rotulo: 'Débito diário (Kz)', tipo: 'inteiro', ...KZ, somenteLeitura: true, padrao: 0 },
    { nome: 'valor_mensal_kz', rotulo: 'Mensalidade dos contratos ativos (Kz)', tipo: 'inteiro', ...KZ, somenteLeitura: true, padrao: 0 },
    { nome: 'ultima_recarga_em', rotulo: 'Última recarga em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'ultima_recarga_kz', rotulo: 'Última recarga (Kz)', tipo: 'inteiro', ...KZ, somenteLeitura: true, padrao: 0 },
    { nome: 'total_recarregado_kz', rotulo: 'Total recarregado (Kz)', tipo: 'inteiro', ...KZ, somenteLeitura: true, padrao: 0 },
    { nome: 'total_debitado_kz', rotulo: 'Total debitado (Kz)', tipo: 'inteiro', ...KZ, somenteLeitura: true, padrao: 0 },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 1000 },
  ],
  unicos: [['cliente_id']],
  unicosGlobais: true,
  distribuicoes: [{ titulo: 'Carteiras por estado', campo: 'estado' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'cliente_id' in valores && valores.cliente_id !== atual.cliente_id) erros.cliente_id = 'O cliente da carteira não muda.';
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('empresas', String(final.cliente_id));
      set('cliente_nome', String(cliente?.nome ?? ''));
      // Carteira nova nasce vazia e bloqueada (sem saldo); a recarga confirmada é que a ativa.
      if (!atual) {
        const v = carteiraInicial(0);
        set('saldo_kz', 0); set('estado', 'bloqueado'); set('dias_restantes', v.dias_restantes);
        set('taxa_diaria_kz', 0); set('valor_mensal_kz', 0); set('total_recarregado_kz', 0); set('total_debitado_kz', 0); set('ultima_recarga_kz', 0); set('ultima_recarga_em', null);
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma carteira não se arquiva: tem saldo e histórico.'); },
  },
});

/**
 * Movimentos da carteira (réplica de Transaction do Base44). Recarga nasce PENDENTE com valor inteiro > 0 e só a ação aprovar (T33c)
 * a confirma; o débito diário é do servidor. Cliente e nome vêm da carteira. Um movimento não se altera nem se arquiva.
 */
export const transacoesCarteira = definirRecurso({
  nome: 'transacoes_carteira',
  rotulo: 'Movimentos da carteira',
  singular: 'Movimento',
  icone: 'contrato',
  campoTitulo: 'descricao',
  ordemPadrao: '-criado_em',
  porEmpresa: false,
  descricao: 'Recargas e débitos diários de cada carteira.',
  campos: [
    { nome: 'carteira_id', rotulo: 'Carteira', tipo: 'ref', ref: 'carteiras_cliente', obrigatorio: true, filtro: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 64, oculto: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('RECARGA', 'Recarga', 'verde'), op('DEBITO_DIARIO', 'Débito diário', 'cinza')], padrao: 'RECARGA', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'valor_kz', rotulo: 'Valor (Kz)', tipo: 'inteiro', min: 1, max: 100000000000, obrigatorio: true, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 300, lista: true },
    { nome: 'comprovativo_url', rotulo: 'Comprovativo', tipo: 'imagem' },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('CONFIRMADO', 'Confirmado', 'verde')], padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'saldo_depois_kz', rotulo: 'Saldo depois (Kz)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'dia', rotulo: 'Dia (Luanda)', tipo: 'data', somenteLeitura: true },
    { nome: 'chave_unica', rotulo: 'Chave', tipo: 'texto', somenteLeitura: true, max: 200, oculto: true },
    { nome: 'confirmado_por', rotulo: 'Confirmado por', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'confirmado_em', rotulo: 'Confirmado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['chave_unica']],
  unicosGlobais: true,
  distribuicoes: [{ titulo: 'Movimentos por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, falhar }) {
      const set = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { if (Object.keys(valores).length > 0) falhar(409, 'Um movimento da carteira não se altera.'); return; }
      const carteira = vazio(final.carteira_id) ? null : servicos.store.obter('carteiras_cliente', String(final.carteira_id));
      if (!carteira) { erros.carteira_id = 'Carteira inexistente.'; return; }
      set('cliente_id', String(carteira.cliente_id ?? '')); set('cliente_nome', String(carteira.cliente_nome ?? ''));
      // Pelo formulário só nasce recarga pendente; débito e confirmação são do servidor.
      set('tipo', 'RECARGA'); set('estado', 'PENDENTE'); set('saldo_depois_kz', null); set('dia', null); set('chave_unica', null); set('confirmado_por', null); set('confirmado_em', null);
      if (vazio(final.descricao)) set('descricao', `Recarga de ${Number(final.valor_kz).toLocaleString('pt-AO')} Kz`);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um movimento da carteira não se arquiva.'); },
  },
});
