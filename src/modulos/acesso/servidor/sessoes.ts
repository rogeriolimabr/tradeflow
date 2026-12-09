// Sessões com token aleatório. Só o hash SHA-256 do token é guardado em disco.

import crypto from 'node:crypto';
import { z } from 'zod';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import type { Registro } from '../../../nucleo/tipos.ts';

const DURACAO_MS = 12 * 60 * 60 * 1000; // 12 h, renovada a cada uso
const RENOVAR_APOS_MS = 15 * 60 * 1000;

const hashToken = (token: string): string => crypto.createHash('sha256').update(token).digest('hex');

const Token = z.string().min(1).max(100);
const OrigemSessao = z.object({
  ip: z.string().catch('').transform((s) => s.slice(0, 64)),
  agente: z.string().catch('').transform((s) => s.slice(0, 200)),
});
const SessaoGuardada = z.object({ id: z.string(), usuario_id: z.string(), expira_em: z.number() });

export interface Sessao extends Registro {
  usuario_id: string;
  expira_em: number;
}
export interface OrigemPedido {
  ip?: string | null;
  agente?: string | null;
}
export interface Sessoes {
  criar: (usuario: { id: string }, origem: OrigemPedido) => { token: string; maxAgeSeg: number };
  validar: (token: string | null) => Sessao | null;
  encerrar: (token: string | null | undefined) => void;
  encerrarDoUsuario: (usuarioId: string, excetoToken?: string | null) => void;
  limparExpiradas: () => number;
}

export function criarSessoes(store: StoreSqlite): Sessoes {
  /** Fecha a sessão e leva consigo o modo «ver como» dela (TVERCOMO). */
  const fecharSessao = (id: string): void => { store.remover('ver_como', id); store.remover('sessoes', id); };
  return {
    criar(usuario, origem) {
      const { ip, agente } = OrigemSessao.parse({ ip: origem.ip ?? '', agente: origem.agente ?? '' });
      const token = crypto.randomBytes(32).toString('base64url');
      const agora = Date.now();
      store.inserir('sessoes', {
        id: hashToken(token),
        usuario_id: usuario.id,
        criado_em: new Date(agora).toISOString(),
        expira_em: agora + DURACAO_MS,
        ip,
        agente,
      });
      return { token, maxAgeSeg: DURACAO_MS / 1000 };
    },

    validar(token) {
      const valido = Token.safeParse(token);
      if (!valido.success) return null;
      const id = hashToken(valido.data);
      const registo = store.obter('sessoes', id);
      const lida = SessaoGuardada.safeParse(registo);
      if (!registo || !lida.success) return null;
      const s: Sessao = { ...registo, usuario_id: lida.data.usuario_id, expira_em: lida.data.expira_em };
      const agora = Date.now();
      if (s.expira_em < agora) {
        fecharSessao(id);
        return null;
      }
      if (s.expira_em - agora < DURACAO_MS - RENOVAR_APOS_MS) {
        store.substituir('sessoes', { ...s, expira_em: agora + DURACAO_MS });
      }
      return s;
    },

    encerrar(token) {
      const valido = Token.safeParse(token);
      if (valido.success) fecharSessao(hashToken(valido.data));
    },

    encerrarDoUsuario(usuarioId, excetoToken = null) {
      const manter = excetoToken ? hashToken(excetoToken) : null;
      for (const s of store.todos('sessoes')) {
        if (s['usuario_id'] === usuarioId && s.id !== manter) fecharSessao(s.id);
      }
    },

    limparExpiradas() {
      const agora = Date.now();
      let n = 0;
      for (const s of store.todos('sessoes')) {
        const expira = s['expira_em'];
        if (typeof expira === 'number' && expira < agora) { fecharSessao(s.id); n++; }
      }
      return n;
    },
  };
}

const OpcoesLimitador = z.object({
  maximo: z.number().int().positive().default(8),
  janelaMs: z.number().int().positive().default(15 * 60 * 1000),
});

export interface Limitador {
  bloqueado: (chave: string) => boolean;
  falhou: (chave: string) => void;
  sucesso: (chave: string) => void;
  limparExpirados: () => number;
}

/** Limita tentativas de login: 8 falhas em 15 min por e-mail+IP. Contagem guardada na base (partilhada entre instâncias). */
export function criarLimitador(store: Pick<StoreSqlite, 'obter' | 'inserir' | 'substituir' | 'remover' | 'todos'>, opcoes: z.input<typeof OpcoesLimitador> = {}): Limitador {
  const { maximo, janelaMs } = OpcoesLimitador.parse(opcoes);
  const idDe = (chave: string): string => crypto.createHash('sha256').update(chave).digest('hex');
  const ler = (id: string): { n: number; inicio: number } | null => {
    const f = store.obter('limite_login', id);
    if (!f) return null;
    const n = Number(f['n']);
    const inicio = Number(f['inicio']);
    if (Date.now() - inicio > janelaMs) { store.remover('limite_login', id); return null; }
    return { n, inicio };
  };
  return {
    bloqueado(chave) {
      const f = ler(idDe(chave));
      return !!f && f.n >= maximo;
    },
    falhou(chave) {
      const id = idDe(chave);
      const f = ler(id);
      if (!f) store.inserir('limite_login', { id, n: 1, inicio: Date.now() });
      else store.substituir('limite_login', { id, n: f.n + 1, inicio: f.inicio });
    },
    sucesso(chave) { store.remover('limite_login', idDe(chave)); },
    limparExpirados() {
      const agora = Date.now();
      let n = 0;
      for (const f of store.todos('limite_login')) {
        if (agora - Number(f['inicio']) > janelaMs) { store.remover('limite_login', f.id); n++; }
      }
      return n;
    },
  };
}
