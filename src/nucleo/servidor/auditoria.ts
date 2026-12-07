// Registo de quem fez o quê. Guarda as diferenças de cada edição.
import type { Registro, Usuario, Valor, ValorJson } from '../tipos.ts';
import { ehAdmin } from '../papel.ts';
import { RECURSOS, recursoInquilino } from '../registro.ts';
import { inteiro } from './http.ts';
import type { StoreSqlite } from './store-sqlite.ts';

const OCULTOS = new Set(['versao', 'atualizado_em', 'atualizado_por']);

export type Diferencas = Record<string, [ValorJson, ValorJson]>;
type Objeto = Readonly<Record<string, Valor>>;

export function diferencas(antes: Objeto | null | undefined, depois: Objeto | null | undefined, secretos: readonly string[] = []): Diferencas {
  const out: Diferencas = {};
  for (const k of new Set([...Object.keys(antes ?? {}), ...Object.keys(depois ?? {})])) {
    if (OCULTOS.has(k) || secretos.includes(k) || k.startsWith('_')) continue;
    const a = antes?.[k] ?? null;
    const d = depois?.[k] ?? null;
    if (JSON.stringify(a) !== JSON.stringify(d)) out[k] = [a, d];
  }
  return out;
}

export interface EntradaAuditoria {
  usuario: Pick<Usuario, 'id' | 'nome'> | null | undefined;
  acao: string;
  recurso: string;
  registro: Registro;
  antes?: Registro | null;
  requestId?: string | null;
}

export type ConsultaAuditoria = Readonly<Record<string, string | undefined>>;

export interface Auditoria {
  registrar: (entrada: EntradaAuditoria) => void;
  listar: (usuario: Usuario, consulta?: ConsultaAuditoria) => { itens: Registro[]; total: number; pagina: number; por_pagina: number; paginas: number };
}

export function criarAuditoria(store: StoreSqlite): Auditoria {
  /** Acrescenta um registo. A auditoria nunca se altera nem apaga (garantido também por trigger). */
  function registrar({ usuario, acao, recurso, registro, antes = null, requestId = null }: EntradaAuditoria): void {
    const def = RECURSOS[recurso];
    const titulo = registro[def?.campoTitulo ?? 'nome'] ?? registro.id;
    store.inserir('auditoria', {
      em: new Date().toISOString(),
      usuario_id: usuario?.id ?? null,
      usuario_nome: usuario?.nome ?? 'sistema',
      empresa_id: recurso === recursoInquilino() ? registro.id : (registro.empresa_id ?? null),
      modulo: def?.modulo ?? 'nucleo',
      recurso,
      registro_id: registro.id ?? null,
      registro_titulo: String(typeof titulo === 'object' ? registro.id : titulo).slice(0, 120),
      acao,
      alteracoes: acao === 'editar' ? diferencas(antes, registro, def?.camposSecretos) : null,
      request_id: requestId,
    });
  }

  function listar(usuario: Usuario, consulta: ConsultaAuditoria = {}) {
    const filtros: Record<string, string | undefined> = { recurso: consulta.recurso, registro_id: consulta.registro_id, usuario_id: consulta.usuario_id, acao: consulta.acao };
    if (!ehAdmin(usuario)) filtros.empresa_id = usuario.empresa_id ?? '__nenhuma__';
    else if (consulta.empresa_id) filtros.empresa_id = consulta.empresa_id;
    const porPagina = inteiro(consulta.por_pagina, 30, 1, 100);
    const pagina = inteiro(consulta.pagina, 1, 1, 100000);
    const { itens, total } = store.pagina('auditoria', { filtros, ordem: '-em', limite: porPagina, deslocamento: (pagina - 1) * porPagina });
    return { itens, total, pagina, por_pagina: porPagina, paginas: Math.max(1, Math.ceil(total / porPagina)) };
  }

  return { registrar, listar };
}
