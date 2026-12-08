// RBAC configurável (TRBACb): funções e permissões são dados por empresa. Cada registo é uma função da empresa
// (chave + o que pode fazer). A decisão continua a ser `pode()`; as matrizes dos módulos servem só de sugestão inicial.
import { definirRecurso } from '../../../nucleo/definir.ts';
import { CATALOGO_PERMISSOES } from '../../../nucleo/registro.ts';
import { ficaSemGestorDeFuncoes, validarMatriz } from '../../../nucleo/rbac.ts';
import type { Registro } from '../../../nucleo/tipos.ts';
import { CAPACIDADE_GERIR_FUNCOES, lerPermissoes, matrizDosRegistos, normalizar } from '../regras.ts';

const VAZIA = '{}';

export const funcoesAcesso = definirRecurso({
  nome: 'funcoes_acesso',
  rotulo: 'Funções e permissões',
  singular: 'Função',
  icone: 'cadeado',
  campoTitulo: 'nome',
  ordemPadrao: 'chave',
  descricao: 'Funções da empresa e o que cada uma pode ver e fazer. Cada alteração fica no histórico e na auditoria.',
  campos: [
    { nome: 'chave', rotulo: 'Chave da função', tipo: 'texto', obrigatorio: true, max: 40, lista: true, ajuda: 'Letras minúsculas, dígitos e _ (não muda depois de criada).' },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 80, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 300 },
    { nome: 'permissoes', rotulo: 'Permissões (recurso → ações, em JSON)', tipo: 'texto', max: 12000, padrao: VAZIA },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  unicos: [['chave']],
  regras: {
    antesDeGravar({ usuario, atual, entrada, valores, final, erros, servicos, pode }) {
      const set = (k: string, v: string | boolean) => { valores[k] = v; final[k] = v; };
      if (!pode('editar', CAPACIDADE_GERIR_FUNCOES)) { erros.permissoes = 'Sem permissão para gerir funções e permissões.'; return; }
      if (atual) set('chave', String(atual.chave)); // a chave não muda
      const chave = String(final.chave ?? '');
      // tipo-unknown: JSON do cliente; validarMatriz verifica-o por inteiro
      let bruto: unknown;
      try { bruto = JSON.parse(String(final.permissoes ?? VAZIA) || VAZIA); } catch { erros.permissoes = 'As permissões não são JSON válido.'; return; }
      const erroMatriz = validarMatriz({ [chave]: bruto }, CATALOGO_PERMISSOES);
      if (erroMatriz.length > 0) { erros.permissoes = erroMatriz[0] ?? 'Permissões inválidas.'; return; }
      const novas = normalizar(lerPermissoes(JSON.stringify(bruto)));
      set('permissoes', JSON.stringify(novas));
      // Ninguém concede o que não tem (um gestor de funções não se promove a si próprio).
      const antes = atual ? lerPermissoes(atual.permissoes) : {};
      for (const [c, acoes] of Object.entries(novas)) for (const a of acoes) {
        if (!(antes[c] ?? []).includes(a) && !pode(a, c)) { erros.permissoes = `Não pode conceder «${a}» em «${c}»: nem você tem essa permissão.`; return; }
      }
      // A empresa nunca fica sem quem edite funções.
      const empresa = atual?.empresa_id ?? usuario.empresa_id ?? entrada.empresa_id ?? null;
      const outras = servicos.store.todos('funcoes_acesso').filter((r) => r.empresa_id === empresa && r.id !== atual?.id);
      const depois = matrizDosRegistos([...outras, { id: String(atual?.id ?? ''), chave, permissoes: String(final.permissoes), ativo: final.ativo !== false, arquivado: false } as Registro]);
      if (ficaSemGestorDeFuncoes(depois)) erros.permissoes = 'A empresa ficaria sem nenhuma função que possa editar funções e permissões.';
    },
    antesDeArquivar({ atual, servicos, falhar, pode }) {
      if (!pode('editar', CAPACIDADE_GERIR_FUNCOES)) falhar(403, 'Sem permissão para gerir funções e permissões.');
      const outras = servicos.store.todos('funcoes_acesso').filter((r) => r.empresa_id === atual.empresa_id && r.id !== atual.id);
      if (ficaSemGestorDeFuncoes(matrizDosRegistos(outras))) falhar(409, 'A empresa ficaria sem nenhuma função que possa editar funções e permissões.');
    },
  },
});
