// Leitura genérica de registros: escopo por empresa, pesquisa, filtros, ordenação, paginação,
// nomes de referências e "onde é usado". Não conhece nenhum cadastro específico.
import type { DefCampo, DefRecursoRegistado, Registro, Usuario, Valor } from '../tipos.ts';
import { RECURSOS, camposDeRef, opcao, recursoInquilino } from '../registro.ts';
import { pode, ehAdmin } from '../permissoes.ts';
import { chaveBusca, vazio } from '../texto.ts';
import { ErroHttp, naoEncontrado, semPermissao, inteiro } from './http.ts';
import type { StoreSqlite } from './store-sqlite.ts';

/** Parâmetros de consulta (vêm do endereço: sempre texto). */
export type Consulta = Readonly<Record<string, string | undefined>>;

// (type e não interface: objetos JSON precisam de assinatura de índice implícita)
export type RefResolvida = { id: string; titulo: string; arquivado: boolean };
/** Registo como vai para a interface: sem segredos, com nomes das referências e da empresa. */
export interface RegistroPublico extends Registro {
  _ref?: Record<string, RefResolvida>;
  _empresa?: string | null;
}
export type Pendencia = { chave: string; rotulo: string };
export type Uso = { recurso: string; campo?: string; rotulo: string; total: number };
export interface OpcaoRef { id: string; titulo: string; detalhe: string | undefined }
export interface Pagina<T> { itens: T[]; total: number; pagina: number; por_pagina: number; paginas: number }

type Ordenavel = string | number | boolean | null;
const textoDe = (v: Valor): string => (typeof v === 'object' && v !== null ? '' : String(v ?? ''));

/** Índice por (recurso, campo, valor) para `achar`, válido só durante uma listagem (#390, #541): evita varrer o recurso por cada registo. Guarda o 1.º registo, como o `find`. */
export type IndiceAchar = Map<string, Map<unknown, Registro>>; // tipo-unknown: valor de campo genérico
export function acharRegistro(store: StoreSqlite, indice: IndiceAchar | undefined, recurso: string, campo: string, valor: string): Registro | null {
  if (!indice) return store.todos(recurso).find((x) => x[campo] === valor) ?? null;
  const chave = `${recurso}\u0000${campo}`;
  let m = indice.get(chave);
  if (!m) {
    m = new Map();
    for (const x of store.todos(recurso)) if (!m.has(x[campo])) m.set(x[campo], x);
    indice.set(chave, m);
  }
  return m.get(valor) ?? null;
}

export function criarLeitura({ store }: { store: StoreSqlite }) {
  function def(nome: string): DefRecursoRegistado {
    const d = RECURSOS[nome];
    if (!d) throw new ErroHttp(404, 'Recurso inexistente.');
    return d;
  }

  function exigir(usuario: Usuario, acao: string, nome: string): void {
    if (!pode(usuario, acao, nome)) throw semPermissao();
  }

  /** Remove campos secretos declarados pelo módulo (ex.: hash da senha). */
  function publico<R extends Registro>(nome: string, r: R): R {
    const c: R = { ...r };
    for (const s of def(nome).camposSecretos) delete c[s];
    return c;
  }

  const acharComIndice = (indice: IndiceAchar | undefined, recurso: string, campo: string, valor: string): Registro | null => acharRegistro(store, indice, recurso, campo, valor);

  function noEscopo(usuario: Usuario, nome: string, r: Registro, indice?: IndiceAchar): boolean {
    if (ehAdmin(usuario)) return true;
    const d = def(nome);
    if (d.inquilino) return r.id === usuario.empresa_id;
    if (!r.empresa_id || r.empresa_id !== usuario.empresa_id) return false;
    // Restrição extra dentro da empresa declarada pelo módulo (ex.: cada um vê só o que é seu).
    return d.escopo ? Boolean(d.escopo(r, { usuario, pode: (acao, chave) => pode(usuario, acao, chave), obter: (recurso, id) => store.obter(recurso, id), achar: (recurso, campo, valor) => acharComIndice(indice, recurso, campo, valor) })) : true;
  }

  /** Título de um registro. Se o campoTitulo for uma referência, usa o título do registro apontado. */
  function titulo(nome: string, r: Registro | null | undefined, profundidade = 0): string {
    if (!r) return '';
    const d = RECURSOS[nome];
    const c = d?.campos.find((x) => x.nome === d.campoTitulo);
    const valorRef = c ? r[c.nome] : undefined;
    if (c?.tipo === 'ref' && c.ref && typeof valorRef === 'string' && valorRef && profundidade < 3) {
      const alvo = store.obter(c.ref, valorRef);
      if (alvo) return titulo(c.ref, alvo, profundidade + 1);
    }
    const v = r[d?.campoTitulo ?? 'nome'];
    return v === null || v === undefined || typeof v === 'object' ? r.id : String(v);
  }

  function obterNoEscopo(usuario: Usuario, nome: string, id: string | null | undefined): Registro {
    const r = store.obter(nome, String(id ?? ''));
    if (!r || !noEscopo(usuario, nome, r)) throw naoEncontrado(def(nome).singular);
    return r;
  }

  function visiveis(usuario: Usuario, nome: string, { empresaId, arquivados }: { empresaId?: string | undefined; arquivados?: string | undefined } = {}): Registro[] {
    const d = def(nome);
    const indice: IndiceAchar = new Map();
    let itens = store.todos(nome).filter((r) => noEscopo(usuario, nome, r, indice));
    if (empresaId && ehAdmin(usuario)) itens = itens.filter((r) => (d.inquilino ? r.id === empresaId : r.empresa_id === empresaId));
    if (arquivados === 'so') return itens.filter((r) => r.arquivado);
    if (arquivados === 'todos') return itens;
    return itens.filter((r) => !r.arquivado);
  }

  /** Acrescenta _ref (nomes das referências) e _empresa para a interface. */
  function enriquecer(nome: string, registros: readonly Registro[]): RegistroPublico[] {
    const refs = def(nome).campos.filter((c): c is DefCampo & { ref: string } => c.tipo === 'ref' && Boolean(c.ref));
    const inquilino = recursoInquilino();
    return registros.map((r) => {
      const out: RegistroPublico = publico(nome, r);
      const nomesRef: Record<string, RefResolvida> = {};
      for (const c of refs) {
        const v = r[c.nome];
        if (!v || typeof v !== 'string') continue;
        const alvo = store.obter(c.ref, v);
        nomesRef[c.nome] = alvo ? { id: alvo.id, titulo: titulo(c.ref, alvo), arquivado: Boolean(alvo.arquivado) } : { id: v, titulo: '(removido)', arquivado: true };
      }
      out._ref = nomesRef;
      if (r.empresa_id) {
        const e = store.obter(inquilino, r.empresa_id);
        const curto = e?.nome_curto;
        out._empresa = e ? (typeof curto === 'string' && curto ? curto : titulo(inquilino, e)) : null;
      }
      return out;
    });
  }

  const pendenciasDe = (nome: string, r: Registro): Pendencia[] => def(nome).pendencias.filter((p) => p.teste(r)).map((p) => ({ chave: p.chave, rotulo: p.rotulo }));
  const textoBusca = (nome: string, r: Registro): string => chaveBusca(def(nome).campos.filter((c) => c.busca).map((c) => textoDe(r[c.nome])).join(' '));

  function valorOrdenacao(c: DefCampo, r: Registro): Ordenavel {
    const v = r[c.nome];
    if (vazio(v)) return null;
    if (c.tipo === 'ref' && c.ref) return chaveBusca(titulo(c.ref, store.obter(c.ref, textoDe(v))));
    if (c.tipo === 'enum') return chaveBusca(opcao(c, textoDe(v))?.rotulo ?? textoDe(v));
    if (typeof v === 'string') return chaveBusca(v);
    return typeof v === 'number' || typeof v === 'boolean' ? v : textoDe(v);
  }

  function filtrar(usuario: Usuario, nome: string, consulta: Consulta = {}): Registro[] {
    const d = def(nome);
    exigir(usuario, 'ler', nome);
    let itens = visiveis(usuario, nome, { empresaId: consulta.empresa_id, arquivados: consulta.arquivados });
    for (const c of d.campos) {
      const f = consulta[c.nome];
      if (f === undefined || f === '') continue;
      if (f === '__vazio') itens = itens.filter((r) => vazio(r[c.nome]));
      else if (c.tipo === 'booleano') itens = itens.filter((r) => Boolean(r[c.nome]) === (f === 'true'));
      else itens = itens.filter((r) => textoDe(r[c.nome]) === String(f)); // String(): chamadas internas em JS podem passar números
    }
    const p = consulta.pendencia ? d.pendencias.find((x) => x.chave === consulta.pendencia) : undefined;
    if (p) itens = itens.filter((r) => p.teste(r));
    if (consulta.q) {
      const termos = chaveBusca(consulta.q).split(' ').filter(Boolean).slice(0, 8);
      itens = itens.filter((r) => { const t = textoBusca(nome, r); return termos.every((x) => t.includes(x)); });
    }
    const ordem = String(consulta.ordenar || d.ordemPadrao);
    const desc = ordem.startsWith('-');
    const campoOrdem = ordem.replace(/^-/, '');
    const c = d.campos.find((x) => x.nome === campoOrdem);
    // issue #540: criado_em/atualizado_em são campos de sistema (não estão em d.campos) e eram ignorados em silêncio
    const dosSistema = !c && (campoOrdem === 'criado_em' || campoOrdem === 'atualizado_em');
    if (c || dosSistema) {
      const chaves = new Map(itens.map((r) => [r.id, c ? valorOrdenacao(c, r) : (vazio(r[campoOrdem]) ? null : textoDe(r[campoOrdem]))]));
      itens.sort((a, b) => {
        const va = chaves.get(a.id) ?? null;
        const vb = chaves.get(b.id) ?? null;
        if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
        const cmp = va < vb ? -1 : va > vb ? 1 : 0;
        return desc ? -cmp : cmp;
      });
    }
    return itens;
  }

  function listar(usuario: Usuario, nome: string, consulta: Consulta = {}): Pagina<RegistroPublico & { _pendencias: number }> {
    const itens = filtrar(usuario, nome, consulta);
    // `limite` é alias de `por_pagina` (issue #478: era ignorado em silêncio e devolvia só 25)
    const porPagina = inteiro(consulta.por_pagina ?? consulta.limite, 25, 1, 200);
    const paginas = Math.max(1, Math.ceil(itens.length / porPagina));
    const pagina = Math.min(inteiro(consulta.pagina, 1, 1, 1e6), paginas);
    const fatia = itens.slice((pagina - 1) * porPagina, pagina * porPagina);
    return {
      itens: enriquecer(nome, fatia).map((r, i) => {
        const original = fatia[i];
        return { ...r, _pendencias: original ? pendenciasDe(nome, original).length : 0 };
      }),
      total: itens.length, pagina, por_pagina: porPagina, paginas,
    };
  }

  /** Onde o registro é usado (para avisar antes de arquivar e impedir exclusão). */
  function usos(nome: string, id: string, { incluirArquivados = false }: { incluirArquivados?: boolean } = {}): Uso[] {
    const conta = (lista: readonly Registro[]) => lista.filter((r) => incluirArquivados || !r.arquivado).length;
    if (def(nome).inquilino) {
      return Object.values(RECURSOS).filter((d) => d.porEmpresa)
        .map((d) => ({ recurso: d.nome, rotulo: d.rotulo, total: conta(store.todos(d.nome).filter((r) => r.empresa_id === id)) }))
        .filter((u) => u.total);
    }
    return camposDeRef(nome).map(({ recurso, campo }) => {
      const dr = def(recurso);
      const c = dr.campos.find((x) => x.nome === campo);
      return { recurso, campo, rotulo: `${dr.rotulo} (${c?.rotulo ?? campo})`, total: conta(store.todos(recurso).filter((r) => r[campo] === id)) };
    }).filter((u) => u.total);
  }

  function obter(usuario: Usuario, nome: string, id: string): RegistroPublico & { _pendencias: Pendencia[]; _usos: Uso[] } {
    exigir(usuario, 'ler', nome);
    const r = obterNoEscopo(usuario, nome, id);
    const [enriquecido] = enriquecer(nome, [r]);
    return { ...(enriquecido ?? r), _pendencias: pendenciasDe(nome, r), _usos: usos(nome, r.id) };
  }

  /** Opções para campos de referência: só registros ativos, filtrados pela regra do campo de origem. */
  function opcoes(usuario: Usuario, nome: string, consulta: Consulta = {}): OpcaoRef[] {
    const d = def(nome);
    exigir(usuario, 'ler', nome);
    let itens = visiveis(usuario, nome, { empresaId: consulta.empresa_id });
    if (d.porEmpresa && ehAdmin(usuario) && !consulta.empresa_id) itens = [];
    const ativa = d.opcaoAtiva;
    if (ativa) itens = itens.filter((r) => ativa(r));
    if (consulta.de) {
      const [rec = '', cmp = ''] = String(consulta.de).split('.');
      const c = RECURSOS[rec]?.campos.find((x) => x.nome === cmp && x.ref === nome);
      for (const [k, lista] of Object.entries(c?.refFiltro ?? {})) itens = itens.filter((r) => lista.includes(r[k]));
    }
    const q = consulta.q;
    if (q) itens = itens.filter((r) => chaveBusca(titulo(nome, r)).includes(chaveBusca(q)));
    const campoDetalhe = d.campos.find((c) => c.tipo === 'enum' && c.obrigatorio && c.lista);
    return itens
      .sort((a, b) => (chaveBusca(titulo(nome, a)) < chaveBusca(titulo(nome, b)) ? -1 : 1))
      .slice(0, inteiro(consulta.limite, 50, 1, 500))
      .map((r) => ({ id: r.id, titulo: titulo(nome, r), detalhe: campoDetalhe ? opcao(campoDetalhe, textoDe(r[campoDetalhe.nome]))?.rotulo : undefined }));
  }

  return { def, exigir, publico, noEscopo, titulo, obterNoEscopo, visiveis, enriquecer, pendenciasDe, filtrar, listar, usos, obter, opcoes };
}

export type Leitura = ReturnType<typeof criarLeitura>;
