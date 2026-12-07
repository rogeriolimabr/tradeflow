// Exportação/importação CSV genérica, guiada por def.importacao de cada recurso:
//   { chaves: [campos para achar o registro existente], sinonimos: { campo: [nomes de coluna] },
//     criarReferencias: [campos ref cujo registro é criado se não existir] }
import type { Dados, DefCampo, DefRecursoRegistado, Registro, Usuario, Valor } from '../tipos.ts';
import { IMPORTAVEIS, opcao, recursoInquilino } from '../registro.ts';
import { lerCsv, escreverCsv, type Celula } from '../csv.ts';
import { chaveBusca, vazio, formatarData } from '../texto.ts';
import { pode, ehAdmin } from '../permissoes.ts';
import { ErroHttp, ehErroHttp, semPermissao } from './http.ts';
import type { StoreSqlite } from './store-sqlite.ts';
import type { Registros } from './registros.ts';
import type { Consulta, RegistroPublico } from './leitura.ts';

const MAX_LINHAS = 5000;
const texto = (v: Valor): string => (typeof v === 'object' && v !== null ? '' : String(v ?? ''));

function mapearCabecalho(d: DefRecursoRegistado, cabecalho: readonly string[]): (DefCampo | null)[] {
  const campos = d.campos.filter((c) => !c.somenteLeitura);
  const sin = d.importacao?.sinonimos ?? {};
  return cabecalho.map((h) => {
    const k = chaveBusca(h);
    return campos.find((c) => chaveBusca(c.nome) === k || chaveBusca(c.rotulo) === k || (sin[c.nome] ?? []).some((s) => chaveBusca(s) === k)) ?? null;
  });
}

function formatarCelula(c: DefCampo, r: RegistroPublico): Celula {
  const v = r[c.nome];
  if (vazio(v)) return '';
  if (c.tipo === 'enum') return opcao(c, texto(v))?.rotulo ?? texto(v);
  if (c.tipo === 'ref') return r._ref?.[c.nome]?.titulo ?? '';
  if (c.tipo === 'booleano') return v ? 'Sim' : 'Não';
  if (c.tipo === 'data') return formatarData(texto(v));
  if (['numero', 'moeda', 'coordenada', 'inteiro'].includes(c.tipo)) return texto(v).replace('.', ',');
  return texto(v);
}

type ResolucaoRef = { valor: string | null } | { novo: string } | { erro: string };

export interface PedidoImportacao {
  csv?: string;
  empresa_id?: string | null;
  simular?: boolean;
}

export interface RelatorioImportacao {
  simulacao: boolean;
  total: number;
  criados: number;
  atualizados: number;
  sem_alteracao: number;
  referencias_novas: string[];
  erros: { linha: number; mensagens: string[] }[];
  colunas: { reconhecidas: { coluna: string; campo: string }[]; ignoradas: string[] };
}

export function criarPlanilhas({ store, registros }: { store: StoreSqlite; registros: Registros }) {
  function exportar(usuario: Usuario, nome: string, consulta: Consulta): string {
    const d = registros.def(nome);
    const itens = registros.enriquecer(nome, registros.filtrar(usuario, nome, consulta));
    const campos = d.campos.filter((c) => !c.oculto);
    const comEmpresa = ehAdmin(usuario) && d.porEmpresa;
    const linhas: Celula[][] = [[...(comEmpresa ? ['Empresa'] : []), ...campos.map((c) => c.rotulo)]];
    for (const r of itens) linhas.push([...(comEmpresa ? [r._empresa ?? ''] : []), ...campos.map((c) => formatarCelula(c, r))]);
    return escreverCsv(linhas);
  }

  function resolverRef(c: DefCampo, valor: string, empresaId: string, podeCriar: boolean): ResolucaoRef {
    if (vazio(valor) || !c.ref) return { valor: null };
    const v = String(valor).trim();
    const alvo = registros.def(c.ref);
    const candidatos = store.todos(c.ref).filter((r) => !r.arquivado && (!alvo.porEmpresa || r.empresa_id === empresaId));
    const porId = candidatos.find((r) => r.id === v);
    if (porId) return { valor: porId.id };
    const iguais = candidatos.filter((r) => chaveBusca(texto(r[alvo.campoTitulo])) === chaveBusca(v));
    const [unico] = iguais;
    if (iguais.length === 1 && unico) return { valor: unico.id };
    if (iguais.length > 1) return { erro: `"${v}" é ambíguo em ${alvo.rotulo.toLowerCase()}.` };
    if (podeCriar) return { novo: v };
    return { erro: `${alvo.singular} "${v}" não encontrado(a).` };
  }

  function procurarExistente(nome: string, entrada: Dados, empresaId: string): Registro | null {
    for (const chave of registros.def(nome).importacao?.chaves ?? []) {
      const k = chaveBusca(texto(entrada[chave]));
      if (!k) continue;
      return store.todos(nome).find((r) => !r.arquivado && r.empresa_id === empresaId && chaveBusca(texto(r[chave])) === k) ?? null;
    }
    return null;
  }

  function importar(usuario: Usuario, nome: string, { csv, empresa_id: empresaPedida, simular = true }: PedidoImportacao = {}): RelatorioImportacao {
    if (!IMPORTAVEIS.includes(nome)) throw new ErroHttp(400, 'Este cadastro não aceita importação.');
    if (!pode(usuario, 'criar', 'importar') || !pode(usuario, 'criar', nome) || !pode(usuario, 'editar', nome)) throw semPermissao();
    const d = registros.def(nome);
    const importacao = d.importacao;
    if (!importacao) throw new ErroHttp(400, 'Este cadastro não aceita importação.');
    const { chaves, criarReferencias = [] } = importacao;
    const empresaId = ehAdmin(usuario) ? empresaPedida : usuario.empresa_id;
    const empresa = empresaId ? store.obter(recursoInquilino(), String(empresaId)) : null;
    if (!empresa || empresa.arquivado) throw new ErroHttp(422, 'Escolha a empresa de destino.');

    const linhas = lerCsv(csv);
    if (linhas.length < 2) throw new ErroHttp(422, 'O arquivo precisa de uma linha de cabeçalho e pelo menos uma linha de dados.');
    if (linhas.length - 1 > MAX_LINHAS) throw new ErroHttp(422, `Máximo de ${MAX_LINHAS} linhas por importação.`);
    const [cabecalho = [], ...dados] = linhas;
    const mapa = mapearCabecalho(d, cabecalho);
    if (!mapa.some((c) => c && (c.obrigatorio || chaves.includes(c.nome)))) {
      const rot = d.campos.filter((c) => c.obrigatorio || chaves.includes(c.nome)).map((c) => c.rotulo).join(', ');
      throw new ErroHttp(422, `Falta uma coluna que identifique o registro (${rot}). Use o modelo exportado.`);
    }

    const relatorio: RelatorioImportacao = {
      simulacao: Boolean(simular), total: dados.length, criados: 0, atualizados: 0, sem_alteracao: 0, referencias_novas: [], erros: [],
      colunas: {
        reconhecidas: cabecalho.flatMap((h, i) => { const c = mapa[i]; return c ? [{ coluna: h, campo: c.rotulo }] : []; }),
        ignoradas: cabecalho.filter((h, i) => !mapa[i] && chaveBusca(h) !== 'empresa'),
      },
    };
    const vistos = new Map<string, number>();
    const novasRefs = new Map<string, { ref: string; titulo: string; id: string | null }>(); // `${ref}|${chave}`

    dados.forEach((celulas, i) => {
      const linha = i + 2;
      const entrada: Dados = {};
      const pendentesRef: [string, string][] = [];
      const erros: string[] = [];
      mapa.forEach((c, j) => {
        if (!c) return;
        const bruto = celulas[j] ?? '';
        if (c.tipo !== 'ref' || !c.ref) { entrada[c.nome] = bruto; return; }
        const r = resolverRef(c, bruto, empresa.id, criarReferencias.includes(c.nome));
        if ('erro' in r) erros.push(`${c.rotulo}: ${r.erro}`);
        else if ('novo' in r) {
          const k = `${c.ref}|${chaveBusca(r.novo)}`;
          if (!novasRefs.has(k)) novasRefs.set(k, { ref: c.ref, titulo: r.novo, id: null });
          pendentesRef.push([c.nome, k]);
        } else entrada[c.nome] = r.valor;
      });
      const chaveLinha = chaves.map((k) => chaveBusca(texto(entrada[k]))).find(Boolean);
      const anterior = chaveLinha ? vistos.get(chaveLinha) : undefined;
      if (chaveLinha && anterior !== undefined) erros.push(`Repetida no arquivo (igual à linha ${anterior}).`);
      else if (chaveLinha) vistos.set(chaveLinha, linha);
      if (erros.length) { relatorio.erros.push({ linha, mensagens: erros }); return; }

      try {
        // Cada linha é atómica: se falhar, nem a linha nem as referências criadas para ela ficam gravadas.
        const executar = (fn: () => void): void => (simular ? fn() : store.transacao(fn));
        executar(() => {
          for (const [campo, k] of pendentesRef) {
            const n = novasRefs.get(k);
            if (!n) continue;
            if (!simular && !n.id) n.id = registros.criar(usuario, n.ref, { [registros.def(n.ref).campoTitulo]: n.titulo, empresa_id: empresa.id }).id;
            entrada[campo] = n.id; // em simulação fica null: ainda não existe
          }
          const existente = procurarExistente(nome, entrada, empresa.id);
          if (existente) {
            // Célula vazia = "não mexer": não apaga o que já está guardado.
            const alteracoes: Dados = Object.fromEntries(Object.entries(entrada).filter(([, v]) => !vazio(v)));
            const r = registros.atualizar(usuario, nome, existente.id, alteracoes, { simular });
            if (r._sem_alteracao) relatorio.sem_alteracao++;
            else relatorio.atualizados++;
          } else {
            registros.criar(usuario, nome, { ...entrada, empresa_id: empresa.id }, { simular });
            relatorio.criados++;
          }
        });
      } catch (e) {
        if (!simular) {
          for (const [, k] of pendentesRef) {
            const n = novasRefs.get(k);
            if (n) n.id = store.obter(n.ref, n.id ?? '')?.id ?? null;
          }
        }
        if (!ehErroHttp(e)) throw e;
        const errosCampo = e.detalhes?.erros;
        const det = errosCampo
          ? Object.entries(errosCampo).map(([k, v]) => `${d.campos.find((c) => c.nome === k)?.rotulo ?? k}: ${v}`)
          : [e.message];
        relatorio.erros.push({ linha, mensagens: det });
      }
    });
    relatorio.referencias_novas = [...novasRefs.values()].map((n) => `${registros.def(n.ref).singular}: ${n.titulo}`);
    return relatorio;
  }

  return { exportar, importar };
}

export type Planilhas = ReturnType<typeof criarPlanilhas>;
