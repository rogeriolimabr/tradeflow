// Sessões com token aleatório. Só o hash SHA-256 do token é guardado em disco.

import crypto from 'node:crypto';

const DURACAO_MS = 12 * 60 * 60 * 1000; // 12 h, renovada a cada uso
const RENOVAR_APOS_MS = 15 * 60 * 1000;

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export function criarSessoes(store) {
  return {
    criar(usuario, { ip, agente }) {
      const token = crypto.randomBytes(32).toString('base64url');
      const agora = Date.now();
      store.inserir('sessoes', {
        id: hashToken(token),
        usuario_id: usuario.id,
        criado_em: new Date(agora).toISOString(),
        expira_em: agora + DURACAO_MS,
        ip: String(ip ?? '').slice(0, 64),
        agente: String(agente ?? '').slice(0, 200),
      });
      return { token, maxAgeSeg: DURACAO_MS / 1000 };
    },

    validar(token) {
      if (!token || typeof token !== 'string' || token.length > 100) return null;
      const id = hashToken(token);
      const s = store.obter('sessoes', id);
      if (!s) return null;
      const agora = Date.now();
      if (s.expira_em < agora) {
        store.remover('sessoes', id);
        return null;
      }
      if (s.expira_em - agora < DURACAO_MS - RENOVAR_APOS_MS) {
        store.substituir('sessoes', { ...s, expira_em: agora + DURACAO_MS });
      }
      return s;
    },

    encerrar(token) {
      if (token) store.remover('sessoes', hashToken(token));
    },

    encerrarDoUsuario(usuarioId, excetoToken = null) {
      const manter = excetoToken ? hashToken(excetoToken) : null;
      for (const s of store.todos('sessoes')) {
        if (s.usuario_id === usuarioId && s.id !== manter) store.remover('sessoes', s.id);
      }
    },

    limparExpiradas() {
      const agora = Date.now();
      let n = 0;
      for (const s of store.todos('sessoes')) if (s.expira_em < agora) { store.remover('sessoes', s.id); n++; }
      return n;
    },
  };
}

/** Limita tentativas de login: 8 falhas em 15 min por e-mail+IP. */
export function criarLimitador({ maximo = 8, janelaMs = 15 * 60 * 1000 } = {}) {
  const falhas = new Map();
  return {
    bloqueado(chave) {
      const f = falhas.get(chave);
      if (!f) return false;
      if (Date.now() - f.inicio > janelaMs) { falhas.delete(chave); return false; }
      return f.n >= maximo;
    },
    falhou(chave) {
      const f = falhas.get(chave);
      if (!f || Date.now() - f.inicio > janelaMs) falhas.set(chave, { n: 1, inicio: Date.now() });
      else f.n++;
      if (falhas.size > 10000) falhas.clear();
    },
    sucesso(chave) { falhas.delete(chave); },
  };
}
