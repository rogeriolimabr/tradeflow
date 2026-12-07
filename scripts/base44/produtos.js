// Catálogo completo do Base44 → produtos do TradeFlow, sem duplicar:
//   · mesmo id, mesmo nome ou mesmo EAN já existente na empresa → REUTILIZA o produto que existe;
//   · EAN repetido com nome diferente (erro de cadastro antigo) → entra sem EAN, com pendência "sem EAN";
//   · sem empresa → não importado (fica guardado em origem_externa).
import { chaveBusca, eanValido } from '../../src/nucleo/texto.ts';
import { soDigitos } from './ligacoes.js';
import { isoBase44, numeroOuNulo, textoOuNulo } from './registos.js';

const PRIORIDADE = { ATIVO: 0, PENDENTE: 1, STANDBY: 2, INATIVO: 3 };
const STATUS = { ATIVO: 'ATIVO', PENDENTE: 'PENDENTE', INATIVO: 'INATIVO', STANDBY: 'INATIVO' };
const CURVAS = ['A', 'B', 'C', 'NAO_CLASSIFICADO'];

export function importarProdutos({ store, gravar, ligacoes, produtos, empresas }) {
  const ordem = [...produtos].sort((a, b) => (PRIORIDADE[a.status] ?? 9) - (PRIORIDADE[b.status] ?? 9) || String(a.created_date).localeCompare(String(b.created_date)));
  const marcas = new Map(store.todos('marcas').map((m) => [`${m.empresa_id}|${chaveBusca(m.nome)}`, m]));

  function marca(empresa, nome) {
    const k = `${empresa}|${chaveBusca(nome)}`;
    if (!textoOuNulo(nome)) return null;
    if (!marcas.has(k)) {
      marcas.set(k, gravar.inserir('marcas', { empresa_id: empresa, nome: nome.trim(), ativo: true }, {
        entidade: 'Produto.marca', origemId: k, dados: { marca: nome, empresa }, criadoEm: null,
      }));
    }
    return marcas.get(k).id;
  }

  for (const p of ordem) {
    if (gravar.anterior('Produto', p.id)) continue;
    const empresa = p.cliente_id;
    if (!empresa || !empresas.has(empresa)) {
      gravar.origem('Produto', p.id, { situacao: 'NAO_IMPORTADO', motivo: 'Produto sem empresa (cliente) reconhecida.', dados: p });
      continue;
    }
    ligacoes.indexarProdutos();
    const idx = ligacoes.indice();
    const ean = soDigitos(p.ean_13);
    const eanOk = ean.length >= 8 && ean.length <= 14 ? ean : null;
    const mesmo = store.obter('produtos', p.id) ?? idx.nome.get(`${empresa}|${chaveBusca(p.nome_produto)}`);
    if (mesmo) {
      gravar.origem('Produto', p.id, { recurso: 'produtos', registroId: mesmo.id, situacao: 'REUTILIZADO', motivo: 'Mesmo produto já existente (mesmo id ou mesmo nome na empresa).', dados: p });
      continue;
    }
    const eanLivre = eanOk && !idx.ean.has(`${empresa}|${eanOk}`) ? eanOk : null;
    const notas = [
      textoOuNulo(p.descricao),
      p.status === 'STANDBY' ? `Em standby no sistema antigo${p.motivo_standby ? `: ${p.motivo_standby}` : ''}.` : null,
      eanOk && !eanLivre ? `EAN ${eanOk} já pertence a outro produto: confirme o código.` : null,
    ].filter(Boolean).join('\n');
    gravar.inserir('produtos', {
      id: p.id,
      empresa_id: empresa,
      nome: String(p.nome_produto).trim().slice(0, 120),
      ean: eanLivre,
      ean_valido: eanLivre ? eanValido(eanLivre) : null,
      marca_id: marca(empresa, p.marca),
      status: STATUS[p.status] ?? 'PENDENTE',
      preco_kz: numeroOuNulo(p.preco_tabela) ?? numeroOuNulo(p.preco),
      categoria: textoOuNulo(p.categoria),
      embalagem: textoOuNulo(p.embalagem_oficial),
      tipo: ['PROPRIO', 'CONCORRENTE'].includes(p.tipo) ? p.tipo : null,
      curva: CURVAS.includes(p.curva) ? p.curva : 'NAO_CLASSIFICADO',
      descricao: notas || null,
    }, { entidade: 'Produto', origemId: p.id, dados: p, criadoEm: isoBase44(p.created_date) });
  }
  ligacoes.indexarProdutos();
}
