// Monta os serviços do núcleo e liga a parte de servidor de cada módulo.
// Instância única por processo (em globalThis para sobreviver ao recarregamento em dev).
import type { Servicos, Usuario, Valor } from '../tipos.ts';
import { lerConfig, type Config } from './config.ts';
import { criarArmazenamento } from './armazenamento.ts';
import { migrarJsonSeNecessario } from './migrar-json.ts';
import { criarAuditoria, type Auditoria } from './auditoria.ts';
import { criarRegistros, type Registros } from './registros.ts';
import { criarPainel, type Painel } from './painel.ts';
import { criarPlanilhas, type Planilhas } from './planilhas.ts';
import { criarArquivos, type Arquivos } from './arquivos.ts';
import type { StoreSqlite } from './store-sqlite.ts';
import { MODULOS_SERVIDOR } from '../../modulos/servidor.js';

/** Liga um pedido HTTP a um utilizador (fornecida por um módulo — hoje o Acesso). */
export interface Autenticacao {
  resolver: (request: Request, opcoes: { publica: boolean; caminho: string }) => { usuario: Usuario | null; token: string | null };
}

// Serviços do núcleo (os módulos acrescentam os seus da mesma forma).
declare module '../tipos.ts' {
  interface Servicos {
    config: Config;
    store: StoreSqlite;
    auditoria: Auditoria;
    registros: Registros;
    painel: Painel;
    planilhas: Planilhas;
    arquivos: Arquivos;
    autenticacao: Autenticacao;
    inicio: Record<string, Valor>;
  }
}

/** O que a parte de servidor de cada módulo devolve. */
export interface ParteServidor {
  nome: string;
  servicos: object;
  autenticacao?: Autenticacao;
  aoIniciar?: () => Record<string, Valor>;
}

const NOMES_DO_NUCLEO = new Set(['config', 'store', 'auditoria', 'registros', 'painel', 'planilhas', 'arquivos', 'autenticacao', 'inicio']);

export function montarServicos({ config = lerConfig(), store }: { config?: Config; store?: StoreSqlite } = {}): Servicos {
  const base = store ?? criarArmazenamento(config);
  const auditoria = criarAuditoria(base);
  // Os serviços dos módulos entram por nome; o tipo de cada um vem da fusão de declarações em Servicos.
  const s = { config, store: base, auditoria, inicio: {} } as Servicos & Record<string, object>;
  s.registros = criarRegistros({ store: base, auditoria, servicos: () => s });
  s.painel = criarPainel({ registros: s.registros, auditoria });
  s.planilhas = criarPlanilhas({ store: base, registros: s.registros });
  s.arquivos = criarArquivos({ config });
  let autenticacao: Autenticacao | null = null;
  for (const criar of MODULOS_SERVIDOR) {
    const m: ParteServidor = criar(s);
    if (NOMES_DO_NUCLEO.has(m.nome) || s[m.nome]) throw new Error(`Nome de módulo de servidor inválido ou repetido: ${m.nome}`);
    s[m.nome] = m.servicos;
    if (m.autenticacao) {
      if (autenticacao) throw new Error('Só um módulo pode fornecer autenticação.');
      autenticacao = m.autenticacao;
    }
    Object.assign(s.inicio, m.aoIniciar?.() ?? {});
  }
  if (!autenticacao) throw new Error('Nenhum módulo forneceu autenticação.');
  s.autenticacao = autenticacao;
  return s;
}

declare global {
  // Uma instância por processo (sobrevive ao recarregamento do Next em desenvolvimento).
  var __tradeflow: Servicos | undefined;
}

export function contexto(): Servicos {
  if (!globalThis.__tradeflow) {
    const config = lerConfig();
    const store = criarArmazenamento(config);
    const migracao = migrarJsonSeNecessario(store, config);
    if (migracao) console.log(`[sqlite] dados antigos migrados para SQLite (cópia em ${migracao.copia}):`, migracao.relatorio);
    const s = montarServicos({ config, store });
    try { s.store.backupDiario(); } catch (e) { console.warn(`[backup] ${e instanceof Error ? e.message : String(e)}`); }
    setInterval(() => { try { s.store.backupDiario(); } catch { /* ignora */ } }, 6 * 60 * 60 * 1000).unref?.();
    process.on('exit', () => s.store.gravarTudo());
    globalThis.__tradeflow = s;
  }
  return globalThis.__tradeflow;
}
