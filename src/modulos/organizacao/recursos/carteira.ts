import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/permissoes.ts';
import type { Registro } from '../../../nucleo/tipos.ts';
import { carteiraInicial, debitarDia, mensalPorCliente, recarregar, type Carteira, type EstadoCarteira } from '../carteira.ts';
import { hojeEmLuanda } from '../rotinas.ts';

const KZ = { min: 0, max: 100000000000 } as const;
const num = (v: unknown): number => Number(v) || 0; // tipo-unknown: valor do registo genérico
const nova = (c: Carteira) => ({ saldo_kz: c.saldo, estado: c.estado, dias_restantes: c.dias_restantes, taxa_diaria_kz: c.taxa_diaria, valor_mensal_kz: c.valor_mensal, total_recarregado_kz: c.total_recarregado, total_debitado_kz: c.total_debitado });
/** Lê a carteira do registo para as regras puras. */
const lerCarteira = (r: Registro): Carteira => ({ saldo: num(r.saldo_kz), total_recarregado: num(r.total_recarregado_kz), total_debitado: num(r.total_debitado_kz), taxa_diaria: num(r.taxa_diaria_kz),
  valor_mensal: num(r.valor_mensal_kz), dias_restantes: num(r.dias_restantes), estado: String(r.estado) as EstadoCarteira });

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
  acoes: [
    { chave: 'debitar_dia', rotulo: 'Debitar o dia de hoje', icone: 'acao', permissao: 'editar', visivel: (_r, u) => ehAdmin(u),
      confirmar: { titulo: 'Debitar o dia?', texto: 'Desconta a mensalidade dos contratos ativos ÷ 30. Só desconta uma vez por dia (Luanda).', rotulo: 'Debitar' },
      executar: ({ registro, usuario, servicos, falhar }) => {
        const mensal = mensalPorCliente(servicos.store.todos('contratos').filter((c) => !c.arquivado) as { cliente_id?: string | null; status?: string | null; valor_mensal?: number | null }[]).get(String(registro.cliente_id)) ?? 0;
        if (mensal <= 0) falhar(409, 'O cliente não tem contratos ativos com mensalidade.');
        const dia = hojeEmLuanda(new Date());
        const chave = `${registro.id}|debito|${dia}`;
        const ja = servicos.store.todos('transacoes_carteira').some((t) => t.chave_unica === chave);
        const r = debitarDia(lerCarteira(registro), mensal, ja);
        if (!r || r.valor <= 0) return { ok: true, debitado: false, motivo: ja ? 'Hoje já foi debitado.' : 'Carteira bloqueada e sem saldo, ou sem valor a debitar.' };
        const agora = new Date().toISOString();
        servicos.registros.criar(usuario, 'transacoes_carteira', { carteira_id: String(registro.id), valor_kz: r.valor, descricao: `Débito diário (${dia})` }, { porServico: true,
          definir: { tipo: 'DEBITO_DIARIO', estado: 'CONFIRMADO', dia, chave_unica: chave, saldo_depois_kz: r.carteira.saldo, confirmado_por: usuario.id, confirmado_em: agora } });
        servicos.registros.atualizar(usuario, 'carteiras_cliente', String(registro.id), {}, { porServico: true, definir: nova(r.carteira) });
        return { ok: true, debitado: true, valor_kz: r.valor, saldo_kz: r.carteira.saldo };
      } },
  ],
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
    antesDeGravar({ atual, valores, final, erros, servicos, falhar, definir }) {
      const set = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { if (Object.keys(valores).length > 0) falhar(409, 'Um movimento da carteira não se altera.'); return; }
      const carteira = vazio(final.carteira_id) ? null : servicos.store.obter('carteiras_cliente', String(final.carteira_id));
      if (!carteira) { erros.carteira_id = 'Carteira inexistente.'; return; }
      set('cliente_id', String(carteira.cliente_id ?? '')); set('cliente_nome', String(carteira.cliente_nome ?? ''));
      if ('estado' in definir) return; // criado por ação do servidor (débito diário)
      // Pelo formulário só nasce recarga pendente; débito e confirmação são do servidor.
      set('tipo', 'RECARGA'); set('estado', 'PENDENTE'); set('saldo_depois_kz', null); set('dia', null); set('chave_unica', null); set('confirmado_por', null); set('confirmado_em', null);
      if (vazio(final.descricao)) set('descricao', `Recarga de ${Number(final.valor_kz).toLocaleString('pt-AO')} Kz`);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um movimento da carteira não se arquiva.'); },
  },
  acoes: [
    { chave: 'aprovar', rotulo: 'Aprovar recarga', icone: 'acao', permissao: 'editar', visivel: (r, u) => r.tipo === 'RECARGA' && r.estado === 'PENDENTE' && ehAdmin(u),
      confirmar: { titulo: 'Aprovar a recarga?', texto: 'O valor entra no saldo da carteira. Só se aprova uma vez.', rotulo: 'Aprovar' },
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (registro.tipo !== 'RECARGA') falhar(400, 'O movimento não é uma recarga.');
        if (registro.estado !== 'PENDENTE') falhar(409, 'A recarga já foi processada.');
        const carteira = servicos.store.obter('carteiras_cliente', String(registro.carteira_id));
        if (!carteira) return falhar(404, 'Carteira não encontrada.');
        const c = recarregar(lerCarteira(carteira), num(registro.valor_kz));
        const agora = new Date().toISOString();
        // Primeiro o movimento (fecha a porta a uma segunda aprovação), depois o saldo.
        servicos.registros.atualizar(usuario, 'transacoes_carteira', String(registro.id), {}, { porServico: true, definir: { estado: 'CONFIRMADO', saldo_depois_kz: c.saldo, confirmado_por: usuario.id, confirmado_em: agora } });
        servicos.registros.atualizar(usuario, 'carteiras_cliente', String(carteira.id), {}, { porServico: true,
          definir: { ...nova(c), ultima_recarga_em: agora, ultima_recarga_kz: num(registro.valor_kz) } });
        return { ok: true, saldo_kz: c.saldo, estado: c.estado };
      } },
  ],
});
