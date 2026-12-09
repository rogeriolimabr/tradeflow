import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio, chaveBusca, eanValido } from '../../../nucleo/texto.ts';
import { TIPO_PRODUTO, CURVA, STATUS_PRODUTO } from '../opcoes.js';

/** Catálogo por empresa. Quem não pode aprovar (editar) cria produtos como pendentes. */
export const produtos = definirRecurso({
  nome: 'produtos',
  rotulo: 'Produtos',
  singular: 'Produto',
  icone: 'caixa',
  campoTitulo: 'nome',
  descricao: 'Catálogo por empresa. Produtos criados no campo entram como pendentes.',
  campos: [
    { nome: 'nome', rotulo: 'Nome do produto', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'sku', rotulo: 'Código interno (SKU)', tipo: 'texto', max: 40, lista: true, busca: true },
    { nome: 'ean', rotulo: 'Código de barras (EAN)', tipo: 'ean', lista: true, busca: true },
    { nome: 'marca_id', rotulo: 'Marca', tipo: 'ref', ref: 'marcas', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_PRODUTO, padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'preco_kz', rotulo: 'Preço de tabela (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 60, busca: true },
    { nome: 'embalagem', rotulo: 'Embalagem', tipo: 'texto', max: 40, ajuda: 'Ex.: 500 g, 1 L, cx 12 un.' },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_PRODUTO, padrao: 'PROPRIO', filtro: true },
    { nome: 'curva', rotulo: 'Curva ABC', tipo: 'enum', opcoes: CURVA, padrao: 'NAO_CLASSIFICADO', filtro: true },
    { nome: 'estoque_minimo', rotulo: 'Stock mínimo (un.)', tipo: 'inteiro', min: 0, max: 1000000, padrao: 0, ajuda: 'Réplica do estoque_minimo do Base44: 0 = sem alerta de ruptura; disponível ≤ mínimo cria alerta (kubuka/ruptura.ts).' },
    { nome: 'saldo_abertura_un', rotulo: 'Saldo de abertura (un.)', tipo: 'inteiro', min: 0, max: 100000000, somenteLeitura: true, ajuda: 'Réplica de saldo_abertura_un do Base44: só a abertura de stock o define (kubuka/abertura-stock.ts); vazio = sem abertura.' },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo' },
    { nome: 'ean_valido', rotulo: 'EAN confere', tipo: 'booleano', somenteLeitura: true, oculto: true },
  ],
  unicos: [['ean'], ['sku']],
  pendencias: [
    { chave: 'pendente', rotulo: 'Aguardando aprovação', teste: (r) => r.status === 'PENDENTE' },
    { chave: 'sem_ean', rotulo: 'Sem código de barras', teste: (r) => vazio(r.ean) },
    { chave: 'ean_invalido', rotulo: 'EAN com dígito errado', teste: (r) => !vazio(r.ean) && !eanValido(r.ean) },
    { chave: 'sem_marca', rotulo: 'Sem marca', teste: (r) => vazio(r.marca_id) },
    { chave: 'sem_preco', rotulo: 'Sem preço', teste: (r) => vazio(r.preco_kz) || Number(r.preco_kz) <= 0 },
  ],
  duplicados: [{ motivo: 'Mesmo nome e embalagem', chave: (r) => `${chaveBusca(r.nome)}|${chaveBusca(r.embalagem)}` }],
  importacao: {
    chaves: ['ean', 'nome'],
    sinonimos: { sku: ['codigo', 'codigo interno', 'referencia'], nome: ['nome_produto', 'produto', 'descricao do produto'], ean: ['ean_13', 'ean13', 'codigo de barras', 'gtin'], marca_id: ['marca'], preco_kz: ['preco', 'preco_tabela'] },
    criarReferencias: ['marca_id'],
  },
  regras: {
    antesDeGravar({ atual, valores, final, pode }) {
      if (!atual && !pode('editar', 'produtos')) { valores.status = 'PENDENTE'; final.status = 'PENDENTE'; }
      valores.ean_valido = final.ean ? eanValido(final.ean) : null;
    },
  },
});
