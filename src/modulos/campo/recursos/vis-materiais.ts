import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';

const CODIGO = /^[A-Z0-9][A-Z0-9._-]{1,39}$/;

/**
 * Catálogo de materiais da Visibilidade PDV (réplica de Vis_MaterialCatalogo e do modo criar_material de visPainelMerchandising):
 * exige módulo ativo na empresa; código 2–40 caracteres (maiúsculas, dígitos, . _ -) único na empresa; nome com 3+ caracteres;
 * stock mínimo inteiro 0–1 000 000; custo unitário em Kz inteiro ≥ 0; unidade «un.» por omissão; o código não se muda; nada se apaga
 * (desativa-se); quem criou e quando vêm do servidor.
 */
export const visMateriais = definirRecurso({
  nome: 'vis_materiais',
  rotulo: 'Visibilidade PDV: catálogo de materiais',
  singular: 'Material de visibilidade',
  icone: 'visita',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Materiais de merchandising (displays, cartazes, bandeiras…) que a empresa pode aplicar nas lojas.',
  campos: [
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', max: 40, obrigatorio: true, lista: true, busca: true },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 140, obrigatorio: true, lista: true, busca: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 60, lista: true, filtro: true },
    { nome: 'unidade', rotulo: 'Unidade', tipo: 'texto', max: 20, padrao: 'un.' },
    { nome: 'stock_minimo', rotulo: 'Stock mínimo', tipo: 'inteiro', min: 0, max: 1000000, padrao: 0 },
    { nome: 'custo_unitario_kz', rotulo: 'Custo unitário (Kz)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'criado_por_id', rotulo: 'Criado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'criado_em', rotulo: 'Criado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      const cfg = servicos.store.todos('vis_config_empresa').find((r) => !r.arquivado && r.empresa_id === empresa);
      if (cfg?.ativo !== true) { erros.codigo = 'A Visibilidade PDV não está ativa nesta empresa.'; return; }
      const codigo = String(final.codigo ?? '').trim().toUpperCase();
      if (!CODIGO.test(codigo)) { erros.codigo = 'Código de 2 a 40 caracteres (letras, números, . _ -).'; return; }
      if (atual && codigo !== String(atual.codigo)) { erros.codigo = 'O código de um material não se altera.'; return; }
      if (String(final.nome ?? '').trim().length < 3) { erros.nome = 'O nome tem de ter pelo menos 3 caracteres.'; return; }
      const repetido = servicos.store.todos('vis_materiais').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && String(r.codigo).toUpperCase() === codigo);
      if (repetido) { erros.codigo = 'Este código já existe nesta empresa.'; return; }
      valores.codigo = codigo; final.codigo = codigo;
      if (vazio(final.unidade)) { valores.unidade = 'un.'; final.unidade = 'un.'; }
      if (atual) { valores.criado_por_id = (atual.criado_por_id ?? null) as never; valores.criado_em = (atual.criado_em ?? null) as never; }
      else { valores.criado_por_id = usuario.id; valores.criado_em = new Date().toISOString(); }
      final.criado_por_id = valores.criado_por_id; final.criado_em = valores.criado_em;
    },
  },
});
