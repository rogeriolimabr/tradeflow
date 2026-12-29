// Registo de quem fez o quê. Guarda as diferenças de cada edição.
import type { Registro, Usuario, Valor, ValorJson } from '../tipos.ts';
import { ehAdmin } from '../papel.ts';
import { pode } from '../permissoes.ts';
import { RECURSOS, recursoInquilino } from '../registro.ts';
import { inteiro } from './http.ts';
import { acharRegistro, type IndiceAchar } from './leitura.ts';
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

/** `semTotal`: só interessa a página pedida (ex.: «recentes» do painel); pára ao enchê-la e o total é só o que se viu. */
export interface OpcoesListagem { semTotal?: boolean }

export interface Auditoria {
  registrar: (entrada: EntradaAuditoria) => void;
  listar: (usuario: Usuario, consulta?: ConsultaAuditoria, opcoes?: OpcoesListagem) => { itens: Registro[]; total: number; pagina: number; por_pagina: number; paginas: number };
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

  /** Só o que o utilizador pode ler: recursos com permissão `ler` e, nos que têm `escopo`, só os registos que o escopo deixa ver. */
  function listar(usuario: Usuario, consulta: ConsultaAuditoria = {}, opcoes: OpcoesListagem = {}) {
    const filtros: Record<string, string | undefined> = { recurso: consulta.recurso, registro_id: consulta.registro_id, usuario_id: consulta.usuario_id, acao: consulta.acao };
    const admin = ehAdmin(usuario);
    if (!admin) filtros.empresa_id = usuario.empresa_id ?? '__nenhuma__';
    else if (consulta.empresa_id) filtros.empresa_id = consulta.empresa_id;
    const porPagina = inteiro(consulta.por_pagina, 30, 1, 100);
    const pagina = inteiro(consulta.pagina, 1, 1, 100000);
    const resposta = (itens: Registro[], total: number) => ({ itens, total, pagina, por_pagina: porPagina, paginas: Math.max(1, Math.ceil(total / porPagina)) });
    if (admin) {
      const r = store.pagina('auditoria', { filtros, ordem: '-em', limite: porPagina, deslocamento: (pagina - 1) * porPagina });
      return resposta(r.itens, r.total);
    }
    const legiveis = Object.keys(RECURSOS).filter((nome) => pode(usuario, 'ler', nome));
    const comEscopo = legiveis.filter((nome) => RECURSOS[nome]?.escopo);
    if (!comEscopo.length) {
      const r = store.pagina('auditoria', { filtros, em: { recurso: legiveis }, ordem: '-em', limite: porPagina, deslocamento: (pagina - 1) * porPagina });
      return resposta(r.itens, r.total);
    }
    // Há recursos com escopo: lê por lotes e avalia o escopo do registo em causa (registo apagado = escondido).
    // A decisão é por registo (não por linha da auditoria): guardada durante a listagem, um registo editado 50 vezes avalia-se uma vez.
    const decisoes = new Map<string, boolean>();
    const indice: IndiceAchar = new Map(); // `achar` dos escopos sem varrer o recurso por cada registo (#541)
    const visivel = (e: Registro): boolean => {
      const def = RECURSOS[String(e.recurso)];
      if (!def?.escopo) return true;
      const chave = `${String(e.recurso)}:${String(e.registro_id ?? '')}`;
      const guardada = decisoes.get(chave);
      if (guardada !== undefined) return guardada;
      const alvo = store.obter(String(e.recurso), String(e.registro_id ?? ''));
      const ok = alvo ? Boolean(def.escopo(alvo, {
        usuario,
        pode: (acao, chave) => pode(usuario, acao, chave),
        obter: (recurso, id) => store.obter(recurso, id),
        achar: (recurso, campo, valor) => acharRegistro(store, indice, recurso, campo, valor),
      })) : false;
      decisoes.set(chave, ok);
      return ok;
    };
    const precisa = pagina * porPagina;
    const LOTE = 500;
    const vistos: Registro[] = [];
    for (let desl = 0; ; desl += LOTE) {
      const lote = store.pagina('auditoria', { filtros, em: { recurso: legiveis }, ordem: '-em', limite: LOTE, deslocamento: desl }).itens;
      for (const e of lote) if (visivel(e)) vistos.push(e);
      if (lote.length < LOTE || (opcoes.semTotal && vistos.length >= precisa)) break;
    }
    return resposta(vistos.slice((pagina - 1) * porPagina, pagina * porPagina), vistos.length);
  }

  return { registrar, listar };
}
