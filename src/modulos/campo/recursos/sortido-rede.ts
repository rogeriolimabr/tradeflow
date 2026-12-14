import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { chaveSortido, erroEscopoSortido } from '../sortido-rede.ts';

const SO_SERVIDOR = ['rede', 'loja_nome', 'produto_nome', 'ean'];

/**
 * Sortido por rede e por loja (réplica de SortidoRede do Base44): que produtos cada rede ou loja deve ter na gôndola.
 * Só o administrador grava (a página é só de admin). Produto ativo da empresa; loja ativa da empresa (leva a rede dela);
 * sem loja é sortido da rede e a rede é obrigatória. Nome, EAN, loja e rede vêm do servidor; o mesmo produto não entra duas
 * vezes no mesmo escopo. Remover = desativar (`ativo`), nada se apaga nem arquiva; produto, loja e rede não se alteram.
 */
export const sortidoRede = definirRecurso({
  nome: 'sortido_rede',
  rotulo: 'Sortido da rede',
  singular: 'Produto do sortido',
  icone: 'caixa',
  campoTitulo: 'produto_nome',
  ordemPadrao: 'rede',
  descricao: 'Produtos que cada rede ou loja deve ter na gôndola; o da loja tem prioridade sobre o da rede.',
  campos: [
    { nome: 'rede', rotulo: 'Rede', tipo: 'texto', max: 60, lista: true, filtro: true, busca: true },
    { nome: 'loja_id', rotulo: 'Loja (vazio = toda a rede)', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'loja_nome', rotulo: 'Nome da loja', tipo: 'texto', max: 100, somenteLeitura: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', obrigatorio: true, filtro: true },
    { nome: 'produto_nome', rotulo: 'Nome do produto', tipo: 'texto', max: 120, somenteLeitura: true, lista: true, busca: true },
    { nome: 'ean', rotulo: 'EAN', tipo: 'texto', max: 20, somenteLeitura: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of ['produto_id', 'loja_id', 'rede']) {
          if (k in valores && (valores[k] ?? null) !== ((atual[k] as string | null | undefined) ?? null)) { erros[k] = 'Este campo não se altera.'; return; }
        }
        for (const k of SO_SERVIDOR) fixar(k, (atual[k] as string | null | undefined) ?? null);
        return;
      }
      let loja = null;
      if (!vazio(final.loja_id)) {
        try { loja = servicos.registros.obterNoEscopo(usuario, 'lojas', String(final.loja_id)); } catch { loja = null; }
        if (!loja || loja.status !== 'ATIVA') { erros.loja_id = 'Loja inexistente ou inativa.'; return; }
      }
      const rede = loja ? String(loja.rede ?? '').trim() : String(final.rede ?? '').trim();
      const e = erroEscopoSortido({ rede, lojaId: loja ? String(loja.id) : null });
      if (e) { erros[e.campo] = e.mensagem; return; }
      let produto = null;
      try { produto = servicos.registros.obterNoEscopo(usuario, 'produtos', String(final.produto_id)); } catch { produto = null; }
      if (!produto || produto.status !== 'ATIVO') { erros.produto_id = 'Produto inexistente ou inativo.'; return; }
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      const chave = chaveSortido({ rede, lojaId: loja ? String(loja.id) : null, produtoId: String(produto.id) });
      const repetido = servicos.store.todos('sortido_rede').some((r) => !r.arquivado && (empresa === '' || r.empresa_id === empresa) && chaveSortido({ rede: String(r.rede ?? ''), lojaId: (r.loja_id as string | null) ?? null, produtoId: String(r.produto_id) }) === chave);
      if (repetido) { erros.produto_id = 'Este produto já está no sortido deste escopo; ative-o em vez de o adicionar.'; return; }
      fixar('rede', rede || null);
      fixar('loja_nome', loja ? String(loja.nome ?? '') : null);
      fixar('produto_nome', String(produto.nome ?? ''));
      fixar('ean', produto.ean ? String(produto.ean) : null);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um produto do sortido não se arquiva: desative-o.'); },
  },
});
