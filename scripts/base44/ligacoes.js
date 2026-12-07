// Resolve as referências do Base44 (ids de User/Repositor/Supervisor/Colaborador, nomes de lojas e de
// produtos) para os registros que JÁ existem no TradeFlow. Nunca cria pessoas nem lojas: o que não
// se reconhece fica por ligar (e o registro original fica guardado em origem_externa).
import { chaveBusca } from '../../src/nucleo/texto.ts';

const unicoPorChave = (lista, chave) => {
  const m = new Map();
  for (const r of lista) {
    const k = chave(r);
    if (!k) continue;
    m.set(k, m.has(k) ? null : r); // null = ambíguo → não se usa
  }
  return m;
};
export const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');
/** Nome do produto sem o "(EAN)" que o Base44 acrescentava no fim. */
export const nomeSemEan = (t) => String(t ?? '').replace(/\s*\(\d{8,14}\)\s*$/, '').trim();
export const eanDoTexto = (t) => (/\((\d{8,14})\)\s*$/.exec(String(t ?? '')) ?? [])[1] ?? null;

export function criarLigacoes(store, identidades) {
  const colabs = store.todos('colaboradores');
  const colabPorId = new Map(colabs.map((c) => [c.id, c]));
  const colabPorUser = new Map();
  for (const [colab, user] of Object.entries(identidades.colaborador_user)) if (colabPorId.has(colab)) colabPorUser.set(user, colab);
  // Ids antigos (Repositor, Supervisor, FichaCadastro e colaboradores de gerações anteriores) → User → colaborador.
  const userDe = { ...identidades.ficha_user, ...identidades.repositor_user, ...identidades.supervisor_user };
  const porNome = new Map();
  for (const c of colabs) {
    for (const k of [`${c.empresa_id}|${chaveBusca(c.nome)}`, `*|${chaveBusca(c.nome)}`]) porNome.set(k, porNome.has(k) ? null : c.id);
  }

  /** Pessoa (colaborador) a partir de qualquer id do Base44 ou do nome, dentro da empresa (se dada). */
  function pessoa(empresa, id, nome) {
    const ok = (cid) => cid && colabPorId.has(cid) && (!empresa || colabPorId.get(cid).empresa_id === empresa) ? cid : null;
    if (id) {
      const direto = ok(id) ?? ok(colabPorUser.get(id)) ?? ok(colabPorUser.get(userDe[id]));
      if (direto) return direto;
    }
    if (nome) return ok(porNome.get(`${empresa ?? '*'}|${chaveBusca(nome)}`)) ?? null;
    return null;
  }
  const empresaDaPessoa = (cid) => colabPorId.get(cid)?.empresa_id ?? null;

  const lojas = store.todos('lojas');
  const lojaPorId = new Map(lojas.map((l) => [l.id, l]));
  const lojaPorNome = unicoPorChave(lojas, (l) => `${l.empresa_id}|${chaveBusca(l.nome)}`);
  function loja(empresa, id, nome) {
    const l = id && lojaPorId.get(id);
    if (l && l.empresa_id === empresa) return l;
    return (nome && lojaPorNome.get(`${empresa}|${chaveBusca(nome)}`)) || null;
  }

  // Produtos: reconstruídos a pedido (o importador acrescenta produtos antes dos levantamentos).
  let indice = null;
  function indexarProdutos() {
    const todos = store.todos('produtos');
    indice = {
      nome: unicoPorChave(todos, (p) => `${p.empresa_id}|${chaveBusca(p.nome)}`),
      ean: new Map(todos.filter((p) => p.ean).map((p) => [`${p.empresa_id}|${p.ean}`, p])),
    };
  }
  function produto(empresa, texto, eanLido) {
    if (!indice) indexarProdutos();
    const porNome = indice.nome.get(`${empresa}|${chaveBusca(nomeSemEan(texto))}`);
    if (porNome) return porNome;
    for (const e of [eanDoTexto(texto), soDigitos(eanLido)]) {
      const p = e && indice.ean.get(`${empresa}|${e}`);
      if (p) return p;
    }
    return null;
  }

  return { pessoa, empresaDaPessoa, loja, lojaPorId, produto, indexarProdutos, indice: () => indice };
}
