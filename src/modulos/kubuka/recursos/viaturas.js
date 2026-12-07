import { definirRecurso } from '../../../nucleo/definir.ts';
import { TIPO_VIATURA, ESTADO_VIATURA } from '../opcoes.js';

export const kubukaViaturas = definirRecurso({
  nome: 'kubuka_viaturas',
  rotulo: 'Viaturas',
  singular: 'Viatura',
  icone: 'caminhao',
  campoTitulo: 'matricula',
  descricao: 'Frota de distribuição. A matrícula é única no sistema todo.',
  campos: [
    { nome: 'matricula', rotulo: 'Matrícula', tipo: 'texto', obrigatorio: true, max: 20, lista: true, busca: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 40, lista: true, busca: true },
    { nome: 'modelo', rotulo: 'Modelo', tipo: 'texto', max: 40, lista: true },
    { nome: 'ano', rotulo: 'Ano', tipo: 'inteiro', min: 1970, max: 2100 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_VIATURA, filtro: true },
    { nome: 'capacidade_kg', rotulo: 'Capacidade (kg)', tipo: 'numero', min: 1 },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADO_VIATURA, padrao: 'OPERACIONAL', lista: true, filtro: true },
    { nome: 'imei_rastreador', rotulo: 'IMEI do rastreador', tipo: 'texto', max: 20 },
  ],
  unicos: [['matricula'], ['imei_rastreador']],
  unicosGlobais: true,
  opcaoAtiva: (r) => !['PARADO'].includes(r.estado),
  distribuicoes: [{ titulo: 'Frota por estado', campo: 'estado' }],
});
