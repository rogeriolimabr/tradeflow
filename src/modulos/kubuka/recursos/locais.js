import { definirRecurso } from '../../../nucleo/definir.ts';
import { TIPO_LOCAL } from '../opcoes.js';

/** Onde o stock está: armazéns e viaturas. O "principal" é de onde saem os pedidos. */
export const kubukaLocais = definirRecurso({
  nome: 'kubuka_locais_stock',
  rotulo: 'Locais de stock',
  singular: 'Local de stock',
  icone: 'armazem',
  campoTitulo: 'nome',
  descricao: 'Armazéns e viaturas com stock. Só um armazém principal por empresa.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 80, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_LOCAL, obrigatorio: true, lista: true, filtro: true },
    { nome: 'viatura_id', rotulo: 'Viatura', tipo: 'ref', ref: 'kubuka_viaturas', lista: true },
    { nome: 'principal', rotulo: 'Armazém principal', tipo: 'booleano', lista: true },
  ],
  unicos: [['nome'], ['viatura_id']],
  validar(r) {
    if ((r.tipo === 'VIATURA') !== !!r.viatura_id) return { viatura_id: r.tipo === 'VIATURA' ? 'Escolha a viatura.' : 'Só locais do tipo viatura têm viatura.' };
    if (r.principal && r.tipo !== 'ARMAZEM') return { principal: 'O principal tem de ser um armazém.' };
    return {};
  },
  regras: {
    antesDeGravar({ usuario, atual, final, erros, servicos, entrada }) {
      if (!final.principal) return;
      const empresa = atual?.empresa_id ?? entrada?.empresa_id ?? usuario.empresa_id;
      const outro = servicos.registros.filtrar(usuario, 'kubuka_locais_stock', { principal: 'true', empresa_id: empresa })
        .find((l) => l.id !== atual?.id && l.empresa_id === empresa);
      if (outro) erros.principal = `"${outro.nome}" já é o armazém principal.`;
    },
  },
});
