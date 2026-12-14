import { z } from 'zod';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { estadoDoLote, planearAbertura, validarContaDoLote, validarFormaLote, type LoteAbertura, type ResultadoRegra } from '../abertura-stock.ts';

// tipo-unknown: registo lido da base, de qualquer tipo
type Linha = Record<string, unknown>;
const CALCULADOS = ['status', 'linhas_total', 'linhas_aplicadas', 'aplicado_por', 'aplicado_em', 'is_teste'];
const linhasSchema = z.array(z.object({ sku: z.string(), quantidade: z.number() }));

function ouFalhar<T>(r: ResultadoRegra<T>): T {
  if (!r.ok) throw Object.assign(new Error(r.motivo), { status: r.estado });
  return r.valor;
}

// tipo-unknown: texto lido de um campo, de qualquer tipo
function lerLinhas(texto: unknown): z.infer<typeof linhasSchema> | null {
  try { const r = linhasSchema.safeParse(JSON.parse(String(texto ?? ''))); return r.success ? r.data : null; } catch { return null; }
}

// tipo-unknown: valor booleano da base (0/1/true/false)
const eAmbienteTeste = (v: unknown): boolean => v === true || v === 1;

/**
 * Lote de abertura de stock (réplica do registo de oliveAbertura.ts): nasce NAO_APLICADO, o ambiente vem da conta,
 * o total tem de bater com a soma das linhas e só a ação `aplicar` (admin/gestor) escreve o saldo de abertura dos produtos.
 * Um SKU já aberto por outro lote aplicado bloqueia; um lote aplicado não se altera nem se arquiva.
 */
export const kubukaAberturasStock = definirRecurso({
  nome: 'kubuka_aberturas_stock',
  rotulo: 'Aberturas de stock',
  singular: 'Abertura de stock',
  icone: 'armazem',
  campoTitulo: 'lote_id',
  ordemPadrao: '-criado_em',
  descricao: 'Lote com o saldo de abertura por SKU. A aplicação escreve só o saldo de abertura do produto, nunca cria movimentos.',
  campos: [
    { nome: 'lote_id', rotulo: 'Lote', tipo: 'texto', obrigatorio: true, max: 70, lista: true, busca: true, ajuda: 'Começa por ABERT- (ex.: ABERT-2026-12-A).' },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'ref', ref: 'contas_contratantes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'data_referencia', rotulo: 'Data de referência', tipo: 'data', obrigatorio: true, lista: true },
    { nome: 'armazem_ref', rotulo: 'Armazém de referência', tipo: 'texto', obrigatorio: true, max: 20, ajuda: 'Maiúsculas, dígitos e hífen (2–20).' },
    { nome: 'linhas', rotulo: 'Linhas (JSON)', tipo: 'textoLongo', obrigatorio: true, max: 20000, ajuda: 'Lista [{"sku":"FULA1L","quantidade":100}], 1 a 50 linhas, SKU único.' },
    { nome: 'total_un', rotulo: 'Total (un.)', tipo: 'inteiro', min: 0, max: 100000000, obrigatorio: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('NAO_APLICADO', 'Não aplicado', 'amarelo'), op('CONCLUIDA', 'Aplicado', 'verde'), op('FALHADA', 'Falhado', 'vermelho')], somenteLeitura: true, padrao: 'NAO_APLICADO', lista: true, filtro: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', somenteLeitura: true, padrao: false, filtro: true },
    { nome: 'linhas_total', rotulo: 'Linhas do plano', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'linhas_aplicadas', rotulo: 'Linhas aplicadas', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'aplicado_por', rotulo: 'Aplicado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'aplicado_em', rotulo: 'Aplicado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  distribuicoes: [{ titulo: 'Aberturas por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_aplicar', rotulo: 'Aberturas por aplicar', teste: (r) => r.status !== 'CONCLUIDA' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, usuario }) {
      if (atual) {
        for (const k of CALCULADOS) delete valores[k];
        if (atual.status === 'CONCLUIDA') { erros.lote_id = 'Um lote aplicado não se altera.'; return; }
      } else {
        const fixo = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
        fixo('status', 'NAO_APLICADO'); fixo('linhas_total', 0); fixo('linhas_aplicadas', 0); fixo('aplicado_por', null); fixo('aplicado_em', null);
      }
      const linhas = lerLinhas(final.linhas);
      if (!linhas) { erros.linhas = 'Linhas inválidas: indique uma lista JSON de {sku, quantidade}.'; return; }
      const total = linhas.reduce((a, x) => a + x.quantidade, 0);
      if (Number(final.total_un) !== total) erros.total_un = `O total não coincide com a soma das linhas (${total}).`;
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      const conta = final.conta_contratante_id ? servicos.store.obter('contas_contratantes', String(final.conta_contratante_id)) : null;
      if (!conta) { erros.conta_contratante_id = 'Conta contratante não encontrada.'; return; }
      if (empresa && conta.empresa_id && conta.empresa_id !== empresa) erros.conta_contratante_id = 'A conta contratante é de outra empresa.';
      const teste = eAmbienteTeste(conta.is_teste);
      valores.is_teste = teste; final.is_teste = teste;
      if (servicos.store.todos('kubuka_aberturas_stock').some((l) => l.empresa_id === empresa && l.id !== atual?.id && l.lote_id === final.lote_id)) erros.lote_id = 'Já existe um lote com este identificador.';
    },
    antesDeArquivar({ atual, falhar }) { if (atual?.status === 'CONCLUIDA') falhar(422, 'Um lote aplicado não se arquiva.'); },
  },
  acoes: [
    { chave: 'aplicar', rotulo: 'Aplicar abertura', icone: 'acao', permissao: 'editar', visivel: (r) => !r.arquivado && estadoDoLote(r as { status?: string }).estado !== 'APLICADO',
      confirmar: { titulo: 'Aplicar a abertura de stock?', texto: 'Grava o saldo de abertura de cada SKU do lote. Não cria movimentos e o lote não se repete.', rotulo: 'Aplicar' },
      executar: ({ registro, usuario, servicos }) => {
        if (!['admin', 'gestor'].includes(String(usuario.papel))) throw Object.assign(new Error('Só a administração e a gestão aplicam a abertura de stock.'), { status: 403 });
        if (registro.status === 'CONCLUIDA') throw Object.assign(new Error('Este lote já foi aplicado.'), { status: 409 });
        const linhas = lerLinhas(registro.linhas);
        if (!linhas) throw Object.assign(new Error('Linhas do lote inválidas.'), { status: 400 });
        const lote: LoteAbertura = {
          lote_id: String(registro.lote_id), is_teste: eAmbienteTeste(registro.is_teste), conta_contratante_id: String(registro.conta_contratante_id),
          data_referencia: String(registro.data_referencia), armazem_ref: String(registro.armazem_ref), total_un: Number(registro.total_un), linhas,
        };
        const { store, registros } = servicos;
        return store.transacao(() => {
          ouFalhar(validarFormaLote(lote, eAmbienteTeste((usuario as Linha).is_teste), new Date().toISOString().slice(0, 10)));
          const conta = store.obter('contas_contratantes', lote.conta_contratante_id);
          ouFalhar(validarContaDoLote(conta ? { status: String(conta.status), is_teste: eAmbienteTeste(conta.is_teste) } : null, lote));
          const produtos = store.todos('produtos').filter((p) => p.empresa_id === registro.empresa_id && !p.arquivado)
            .map((p) => ({ id: String(p.id), sku: String(p.sku ?? ''), nome: String(p.nome ?? ''), saldo_abertura_un: p.saldo_abertura_un == null ? null : Number(p.saldo_abertura_un) }));
          const registadas: Record<string, { lote_id: string; quantidade: number }> = {};
          for (const o of store.todos('kubuka_aberturas_stock')) {
            if (o.empresa_id !== registro.empresa_id || o.id === registro.id || o.arquivado || o.status !== 'CONCLUIDA') continue;
            for (const x of lerLinhas(o.linhas) ?? []) registadas[x.sku] = { lote_id: String(o.lote_id), quantidade: x.quantidade };
          }
          const movimentos: Record<string, { data_hora: string }[]> = {};
          for (const m of store.todos('kubuka_movimentos_stock')) {
            if (m.empresa_id !== registro.empresa_id || m.arquivado) continue;
            (movimentos[String(m.produto_id)] ??= []).push({ data_hora: String(m.em ?? m.criado_em ?? '') });
          }
          const { plano } = ouFalhar(planearAbertura(lote, produtos, registadas, movimentos));
          for (const p of plano) {
            if (p.antes !== p.depois) registros.atualizar(usuario, 'produtos', p.produto_id, {}, { porServico: true, definir: { saldo_abertura_un: p.depois } });
          }
          return registros.atualizar(usuario, 'kubuka_aberturas_stock', String(registro.id), {}, { porServico: true, definir: {
            status: 'CONCLUIDA', linhas_total: plano.length, linhas_aplicadas: plano.length, aplicado_por: usuario.id, aplicado_em: new Date().toISOString(),
          } });
        });
      } },
  ],
});
