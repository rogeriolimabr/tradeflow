import { definirRecurso } from '../../../nucleo/definir.ts';
import { chaveBusca } from '../../../nucleo/texto.ts';
import { TIPO_MARCA } from '../opcoes.js';

/** "ALIMO"/"Alimo", "Miraculos"/"Miraculous": mesma chave. */
const chaveMarca = (r) => chaveBusca(r.nome).replace(/[^a-z0-9]/g, '').replace(/s$/, '').replace(/u(?=s?$)/, '');

export const marcas = definirRecurso({
  nome: 'marcas',
  rotulo: 'Marcas',
  singular: 'Marca',
  icone: 'etiqueta',
  campoTitulo: 'nome',
  descricao: 'Marcas próprias e concorrentes acompanhadas no PDV.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 60, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_MARCA, padrao: 'PROPRIA', lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 60, lista: true, busca: true },
    { nome: 'cor', rotulo: 'Cor', tipo: 'cor' },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  unicos: [['nome']],
  opcaoAtiva: (r) => r.ativo !== false,
  duplicados: [{ motivo: 'Nome muito parecido', chave: chaveMarca }],
  importacao: { chaves: ['nome'], sinonimos: { nome: ['marca'] } },
});
