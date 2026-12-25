import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio, chaveBusca } from '../../../nucleo/texto.ts';
import { FUNCOES_CHEFIA, FUNCOES_CAMPO } from '../../organizacao/opcoes.js';
import { TIPOS_LOJA, STATUS_LOJA, CLASSIFICACAO } from '../opcoes.js';
import { temGps, gpsGenerico, lojasMuitoProximas } from '../regras.js';

/** Ponto de venda atendido, com localização para validar o check-in. */
export const lojas = definirRecurso({
  nome: 'lojas',
  rotulo: 'Lojas',
  singular: 'Loja',
  icone: 'loja',
  campoTitulo: 'nome',
  descricao: 'Pontos de venda (PDV) atendidos, com localização para validar o check-in.',
  campos: [
    { nome: 'nome', rotulo: 'Nome da loja', tipo: 'texto', obrigatorio: true, max: 100, lista: true, busca: true },
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', max: 30, lista: true, busca: true },
    { nome: 'rede', rotulo: 'Rede / bandeira', tipo: 'texto', max: 60, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS_LOJA, padrao: 'SUPERMERCADO', filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_LOJA, padrao: 'ATIVA', lista: true, filtro: true },
    { nome: 'classificacao', rotulo: 'Classificação', tipo: 'enum', opcoes: CLASSIFICACAO, lista: true, filtro: true },
    { nome: 'promotor_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CAMPO }, lista: true, filtro: true, secao: 'Equipa' },
    { nome: 'supervisor_id', rotulo: 'Supervisor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA }, filtro: true, secao: 'Equipa' },
    { nome: 'meta_kz', rotulo: 'Meta mensal (Kz)', tipo: 'moeda', min: 0, padrao: 0, secao: 'Equipa' },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 40, padrao: 'Luanda', secao: 'Localização' },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 60, lista: true, busca: true, secao: 'Localização' },
    { nome: 'zona', rotulo: 'Zona / bairro', tipo: 'texto', max: 60, busca: true, secao: 'Localização' },
    { nome: 'endereco', rotulo: 'Endereço', tipo: 'textoLongo', secao: 'Localização' },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90, secao: 'Localização' },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180, secao: 'Localização' },
    { nome: 'geofence_metros', rotulo: 'Raio do check-in (m)', tipo: 'inteiro', min: 20, max: 5000, padrao: 200, secao: 'Localização', ajuda: 'Distância máxima para aceitar o check-in.' },
    { nome: 'usa_sortido', rotulo: 'Usa sortido', tipo: 'booleano', padrao: false, filtro: true, ajuda: 'Com o sortido ligado, os produtos do check fora do sortido da loja/rede ficam marcados.' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  unicos: [['codigo'], ['nome']],
  validar(r) {
    return vazio(r.latitude) !== vazio(r.longitude) ? { longitude: 'Preencha latitude e longitude juntas.' } : {};
  },
  pendencias: [
    { chave: 'sem_gps', rotulo: 'Sem coordenadas GPS', teste: (r) => !temGps(r) },
    { chave: 'gps_generico', rotulo: 'GPS genérico (centro de Luanda)', teste: gpsGenerico },
    { chave: 'sem_promotor', rotulo: 'Ativa sem promotor', teste: (r) => r.status === 'ATIVA' && vazio(r.promotor_id) },
    { chave: 'sem_municipio', rotulo: 'Sem município', teste: (r) => vazio(r.municipio) },
  ],
  duplicados: [
    { motivo: 'Mesmo nome', chave: (r) => chaveBusca(r.nome) },
    { motivo: 'Lojas a menos de 25 m', detectar: (lojasDaEmpresa) => lojasMuitoProximas(lojasDaEmpresa, 25) },
  ],
  distribuicoes: [{ titulo: 'Lojas por situação', campo: 'status' }],
  importacao: {
    chaves: ['codigo', 'nome'],
    sinonimos: { nome: ['nome_loja', 'loja'], codigo: ['cod_loja', 'cod loja', 'codigo da loja'], promotor_id: ['promotor', 'repositor'], supervisor_id: ['supervisor'] },
  },
});
