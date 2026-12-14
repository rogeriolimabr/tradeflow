import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';
import { acaoSugeridaDe, diferencaPrecoPct, impactoDe, motivosDoImpacto } from '../inteligencia-concorrente.ts';

const KZ_MAX = 1_000_000_000;
const NIVEL = [op('ALTA', 'Alta', 'verde'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')];
const DIAS_VALIDADE = 30;

/**
 * Observação da concorrência em loja (réplica de InteligenciaConcorrente do Base44, MarketIntelligence). Foto e produto
 * obrigatórios; preços em Kz inteiros; o autor, a hora e a validade (30 dias) vêm do servidor e nascem ATIVO; o produto do
 * catálogo, se indicado, é da mesma empresa e não arquivado; só `ver_todos` vê as de outros utilizadores; o conteúdo da
 * observação não se altera depois de gravada (só se arquiva pela ação `arquivar`).
 */
export const crmInteligenciaConcorrente = definirRecurso({
  nome: 'crm_inteligencia_concorrente',
  rotulo: 'Inteligência de mercado',
  singular: 'Observação da concorrência',
  icone: 'camara',
  campoTitulo: 'produto_concorrente',
  ordemPadrao: '-criado_em',
  descricao: 'O que a concorrência faz nas lojas: preço, promoção, exposição e ruptura, com foto. Expira em 30 dias.',
  campos: [
    { nome: 'loja', rotulo: 'Loja', tipo: 'texto', max: 120, lista: true, busca: true },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'texto', max: 64 },
    { nome: 'usuario_id', rotulo: 'Utilizador', tipo: 'texto', max: 64, somenteLeitura: true, filtro: true },
    { nome: 'usuario_nome', rotulo: 'Nome do utilizador', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'foto_url', rotulo: 'Foto analisada', tipo: 'texto', obrigatorio: true, max: 500 },
    { nome: 'produto_concorrente', rotulo: 'Produto concorrente', tipo: 'texto', obrigatorio: true, max: 160, lista: true, busca: true },
    { nome: 'marca_concorrente', rotulo: 'Marca concorrente', tipo: 'texto', max: 80, lista: true, filtro: true },
    { nome: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 80, filtro: true },
    { nome: 'embalagem', rotulo: 'Embalagem', tipo: 'texto', max: 60 },
    { nome: 'ean', rotulo: 'EAN', tipo: 'texto', max: 20 },
    { nome: 'produto_concorrente_id', rotulo: 'Produto do catálogo', tipo: 'ref', ref: 'crm_produtos_concorrentes' },
    { nome: 'produto_comparavel_id', rotulo: 'Nosso produto comparável', tipo: 'ref', ref: 'produtos' },
    { nome: 'produto_comparavel', rotulo: 'Nome do produto comparável', tipo: 'texto', max: 160, somenteLeitura: true },
    { nome: 'diferenca_preco_pct', rotulo: 'Diferença de preço (%)', tipo: 'inteiro', min: -100000, max: 100, somenteLeitura: true, ajuda: 'Positivo = o concorrente é mais barato que o nosso produto comparável.' },
    { nome: 'similaridade', rotulo: 'Similaridade', tipo: 'enum', opcoes: NIVEL },
    { nome: 'preco_observado', rotulo: 'Preço observado (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, lista: true },
    { nome: 'preco_anterior', rotulo: 'Preço anterior (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX },
    { nome: 'preco_promocional', rotulo: 'Preço promocional (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX },
    { nome: 'promocao', rotulo: 'Promoção', tipo: 'enum', opcoes: [op('CONFIRMADA', 'Confirmada', 'verde'), op('POSSIVEL', 'Possível', 'amarelo'), op('SEM_PROMOCAO', 'Sem promoção', 'cinza')], lista: true, filtro: true },
    { nome: 'mecanica_promocional', rotulo: 'Mecânica promocional', tipo: 'texto', max: 200 },
    { nome: 'facings', rotulo: 'Facings', tipo: 'inteiro', min: 0, max: 1000 },
    { nome: 'ponto_extra', rotulo: 'Ponto extra', tipo: 'booleano', padrao: false },
    { nome: 'exposicao', rotulo: 'Exposição', tipo: 'texto', max: 120 },
    { nome: 'ruptura', rotulo: 'Ruptura identificada', tipo: 'booleano', padrao: false, filtro: true },
    { nome: 'confianca', rotulo: 'Confiança da análise', tipo: 'enum', opcoes: NIVEL },
    { nome: 'impacto', rotulo: 'Impacto potencial', tipo: 'enum', opcoes: [op('BAIXO', 'Baixo', 'cinza'), op('MEDIO', 'Médio', 'amarelo'), op('ALTO', 'Alto', 'amarelo'), op('CRITICO', 'Crítico', 'vermelho')], lista: true, filtro: true },
    { nome: 'impacto_motivos', rotulo: 'Motivos do impacto', tipo: 'textoLongo', max: 1000 },
    { nome: 'analise', rotulo: 'Análise estruturada', tipo: 'textoLongo', max: 3000 },
    { nome: 'acao_sugerida', rotulo: 'Ação sugerida', tipo: 'textoLongo', max: 500 },
    { nome: 'fontes_web', rotulo: 'Fontes web (JSON)', tipo: 'textoLongo', max: 4000 },
    { nome: 'data_expira', rotulo: 'Expira em', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVO', 'Ativo', 'verde'), op('ARQUIVADO', 'Arquivado', 'cinza')], padrao: 'ATIVO', somenteLeitura: true, lista: true, filtro: true },
  ],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'crm_inteligencia_concorrente') || r.usuario_id === usuario.id,
  distribuicoes: [{ titulo: 'Observações por impacto', campo: 'impacto' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      if (atual) {
        if (!pode(usuario, 'ver_todos', 'crm_inteligencia_concorrente') && atual.usuario_id !== usuario.id) falhar(403, 'Observação de outro utilizador.');
        // a ação `arquivar` (porServico) é a única que muda o estado; qualquer outra alteração é recusada
        if (final.status === 'ARQUIVADO' && atual.status === 'ATIVO') return;
        falhar(409, 'A observação já foi gravada: só se arquiva.');
        return;
      }
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      const empresa = String(final.empresa_id ?? usuario.empresa_id ?? '');
      if (!vazio(final.produto_concorrente_id)) {
        const p = servicos.store.obter('crm_produtos_concorrentes', String(final.produto_concorrente_id));
        if (!p) return falhar(422, 'Produto concorrente inexistente.');
        if (String(p.empresa_id ?? '') !== empresa) return falhar(403, 'O produto concorrente é de outra empresa.');
        if (p.arquivado) return falhar(409, 'O produto concorrente está arquivado.');
      }
      let difPct: number | null = null;
      if (!vazio(final.produto_comparavel_id)) {
        const nosso = servicos.store.obter('produtos', String(final.produto_comparavel_id));
        if (!nosso) return falhar(422, 'Produto comparável inexistente.');
        if (String(nosso.empresa_id ?? '') !== empresa) return falhar(403, 'O produto comparável é de outra empresa.');
        fixar('produto_comparavel', String(nosso.nome ?? ''));
        difPct = diferencaPrecoPct(Number(nosso.preco_kz) || null, final.preco_observado == null ? null : Number(final.preco_observado));
      }
      fixar('diferenca_preco_pct', difPct as unknown as string | null); // tipo-unknown: fixar aceita texto; o campo é inteiro
      const obs = { preco_observado: final.preco_observado == null ? null : Number(final.preco_observado), promocao: String(final.promocao ?? ''), ponto_extra: !!final.ponto_extra, facings: final.facings == null ? null : Number(final.facings), ruptura: !!final.ruptura };
      if (vazio(final.impacto)) {
        fixar('impacto', impactoDe(obs, difPct));
        if (vazio(final.impacto_motivos)) fixar('impacto_motivos', motivosDoImpacto(obs, difPct).join('; ') || null);
      }
      if (vazio(final.acao_sugerida)) fixar('acao_sugerida', acaoSugeridaDe(obs, difPct));
      if (!vazio(final.fontes_web)) {
        try {
          const j: unknown = JSON.parse(String(final.fontes_web)); // tipo-unknown: JSON ainda não validado
          if (!Array.isArray(j)) erros.fontes_web = 'As fontes web têm de ser uma lista JSON.';
        } catch { erros.fontes_web = 'As fontes web não são JSON válido.'; }
      }
      fixar('usuario_id', usuario.id);
      fixar('usuario_nome', usuario.nome ?? null);
      fixar('status', 'ATIVO');
      fixar('data_expira', new Date(Date.now() + DIAS_VALIDADE * 86_400_000).toISOString());
    },
  },
  acoes: [
    { chave: 'arquivar', rotulo: 'Arquivar observação', icone: 'acao', permissao: 'editar',
      visivel: (r) => !r.arquivado && r.status !== 'ARQUIVADO',
      executar: ({ registro, usuario, servicos }) => {
        if (registro.status === 'ARQUIVADO') throw Object.assign(new Error('A observação já está arquivada.'), { status: 409 });
        return servicos.registros.atualizar(usuario, 'crm_inteligencia_concorrente', String(registro.id), {}, { porServico: true, definir: { status: 'ARQUIVADO' } });
      } },
  ],
});
