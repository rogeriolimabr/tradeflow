import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { aplicarPreco, erroPreco, MOTIVOS_PRECO, type HistoricoPreco } from '../pesquisa-repositor.ts';

const MOTIVOS = [op('promocao', 'Promoção', 'amarelo'), op('aumento_fornecedor', 'Aumento do fornecedor', 'vermelho'), op('correcao_erro', 'Correção de erro', 'cinza'), op('outro', 'Outro', 'cinza')];
const SO_SERVIDOR = ['produto_concorrente_nome', 'marca', 'peso_volume', 'subcategoria', 'usuario_id', 'usuario_nome', 'observado_em', 'confirmado_em', 'historico'];
const FIXOS = ['loja_id', 'produto_concorrente_id'];

// tipo-unknown: o histórico está guardado como texto JSON
function lerHistorico(v: unknown): HistoricoPreco[] {
  // tipo-unknown: resultado de JSON.parse, validado logo a seguir
  try { const r: unknown = JSON.parse(String(v ?? '[]')); return Array.isArray(r) ? (r as HistoricoPreco[]) : []; } catch { return []; }
}

/**
 * Preço da concorrência por loja (réplica de PrecoConcorrenteLoja / gerirPrecoConcorrenteLoja do Base44).
 * Um por loja e produto; a primeira gravação não tem histórico, alterar acrescenta linha (motivo «outro» se faltar);
 * `confirmar` só renova a data de confirmação; preço > 0 ou «não tem na loja».
 */
export const precosConcorrenteLoja = definirRecurso({
  nome: 'precos_concorrente_loja',
  rotulo: 'Preços da concorrência por loja',
  singular: 'Preço da concorrência',
  icone: 'etiqueta',
  campoTitulo: 'produto_concorrente_nome',
  ordemPadrao: '-observado_em',
  descricao: 'Preço de cada produto concorrente em cada loja, com histórico de alterações e confirmação na visita.',
  campos: [
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_concorrente_id', rotulo: 'Produto concorrente', tipo: 'ref', ref: 'produtos_concorrentes', obrigatorio: true, lista: true, filtro: true },
    { nome: 'produto_concorrente_nome', rotulo: 'Nome do produto', tipo: 'texto', max: 160, somenteLeitura: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'peso_volume', rotulo: 'Peso / volume', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'subcategoria', rotulo: 'Subcategoria', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'preco', rotulo: 'Preço atual (Kz)', tipo: 'moeda', min: 0, lista: true },
    { nome: 'nao_tem_na_loja', rotulo: 'Não tem na loja', tipo: 'booleano', padrao: false, filtro: true },
    { nome: 'motivo_alteracao', rotulo: 'Motivo da alteração', tipo: 'enum', opcoes: MOTIVOS },
    { nome: 'confirmar', rotulo: 'Só confirmar o preço', tipo: 'booleano', oculto: true },
    { nome: 'usuario_id', rotulo: 'Quem definiu (id)', tipo: 'texto', max: 64, somenteLeitura: true, oculto: true },
    { nome: 'usuario_nome', rotulo: 'Quem definiu o preço', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'observado_em', rotulo: 'Preço atual desde', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'confirmado_em', rotulo: 'Última confirmação na visita', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'historico', rotulo: 'Histórico de preços (JSON)', tipo: 'textoLongo', max: 200000, somenteLeitura: true },
  ],
  unicos: [['loja_id', 'produto_concorrente_id']],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      // tipo-unknown: valor de campo livre, fixado pelo servidor
      const fixar = (k: string, v: string | boolean | number | null) => { valores[k] = v; final[k] = v; };
      const agora = new Date().toISOString();
      // O motivo vale só para este pedido (como no Base44): o que ficou da alteração anterior não conta.
      const motivoPedido = atual ? (valores.motivo_alteracao ?? null) : final.motivo_alteracao;
      for (const k of SO_SERVIDOR) fixar(k, atual ? (atual[k] as string | null) ?? null : null);
      const autor = { id: String(usuario.id), nome: String(usuario.nome ?? usuario.email ?? usuario.id) };

      if (atual) {
        for (const k of FIXOS) fixar(k, atual[k] as string | null);
        if (final.confirmar === true) {
          // Confirmar não altera o preço: só renova a data de confirmação.
          fixar('preco', (atual.preco as number | null) ?? null); fixar('nao_tem_na_loja', atual.nao_tem_na_loja === true);
          fixar('confirmado_em', agora); fixar('confirmar', false);
          return;
        }
      } else {
        const prod = vazio(final.produto_concorrente_id) ? null : servicos.store.obter('produtos_concorrentes', String(final.produto_concorrente_id));
        if (!prod || prod.arquivado || (usuario.empresa_id && prod.empresa_id !== usuario.empresa_id)) {
          erros.produto_concorrente_id = 'Produto concorrente não encontrado nesta empresa.';
          return;
        }
        fixar('produto_concorrente_nome', String(prod.nome ?? '')); fixar('marca', (prod.marca as string | null) ?? null);
        fixar('peso_volume', (prod.peso_volume as string | null) ?? null); fixar('subcategoria', (prod.subcategoria as string | null) ?? null);
      }
      fixar('confirmar', false);
      const nao_tem = final.nao_tem_na_loja === true;
      const e = erroPreco({ preco: final.preco, nao_tem });
      if (e) { erros.preco = e; return; }
      if (!vazio(motivoPedido) && !(MOTIVOS_PRECO as readonly string[]).includes(String(motivoPedido))) { erros.motivo_alteracao = 'Motivo desconhecido.'; return; }
      const novo = aplicarPreco(
        atual ? { preco: (atual.preco as number | null) ?? null, nao_tem_na_loja: atual.nao_tem_na_loja === true, historico: lerHistorico(atual.historico) } : null,
        { preco: final.preco, nao_tem, motivo: motivoPedido }, agora, autor,
      );
      fixar('motivo_alteracao', vazio(motivoPedido) ? null : String(motivoPedido));
      fixar('preco', novo.preco); fixar('nao_tem_na_loja', novo.nao_tem_na_loja);
      fixar('historico', JSON.stringify(novo.historico));
      fixar('usuario_id', autor.id); fixar('usuario_nome', autor.nome);
      fixar('observado_em', agora); fixar('confirmado_em', agora);
    },
  },
});
