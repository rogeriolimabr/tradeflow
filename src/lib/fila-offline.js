// Fila de operações feitas sem internet. Genérica: não sabe o que são visitas nem fotos.
// Cada item: { usuario_id, recurso, acao, client_id?, id?, dados, imagens?: { campo: dataUrl } }.
// A fila é por pessoa: num telemóvel partilhado, cada um só envia o que fez (nunca em nome de outro).
// Ao sincronizar: envia primeiro as imagens (substitui o dataUrl pelo endereço devolvido),
// depois as operações por ordem. O servidor é idempotente (client_id), por isso reenviar é seguro.
import { enfileirar, listarFila, atualizarNaFila, removerDaFila } from './armazem-local.js';

export const LOTE = 50;

let contadorLocal = 0;
export function novoClientId(prefixo = 'op') {
  // Sem Math.random: onde falta randomUUID (contextos não seguros) usa getRandomValues; só em último caso hora + contador.
  const c = typeof crypto !== 'undefined' ? crypto : null;
  const aleatorio = c?.randomUUID ? c.randomUUID().replace(/-/g, '')
    : c?.getRandomValues ? Array.from(c.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
    : `${Date.now().toString(36)}${(contadorLocal++).toString(36)}`;
  return `${prefixo}-${aleatorio}`.slice(0, 64);
}

export const referenciaLocal = (clientId) => `cli:${clientId}`;

export function adicionarOperacao(op, usuarioId) {
  if (!usuarioId) throw new Error('Operação offline sem usuário.');
  return enfileirar({ ...op, usuario_id: usuarioId, tentativas: 0, erro: null });
}

/** Operações desta pessoa (as antigas, sem dono registado, ficam com quem as enviar primeiro). */
const daPessoa = (usuarioId) => (i) => !i.descartado && (!i.usuario_id || i.usuario_id === usuarioId);

/**
 * Envia a fila. `enviarImagem(dataUrl) → { valor }`, `enviarLote(operacoes) → { resultados }`.
 * Devolve { enviadas, pendentes, falhas, semRede }.
 */
export async function sincronizarFila({ usuarioId, enviarImagem, enviarLote }) {
  const fila = (await listarFila()).filter(daPessoa(usuarioId)).sort((a, b) => a.seq - b.seq);
  let enviadas = 0;
  try {
    for (const item of fila) {
      for (const [campo, dataUrl] of Object.entries(item.imagens ?? {})) {
        const { valor } = await enviarImagem(dataUrl);
        item.dados = { ...item.dados, [campo]: valor };
        delete item.imagens[campo];
        await atualizarNaFila(item);
      }
    }
    for (let i = 0; i < fila.length; i += LOTE) {
      const lote = fila.slice(i, i + LOTE);
      const { resultados } = await enviarLote(lote.map((x) => ({ op_id: x.seq, recurso: x.recurso, acao: x.acao, client_id: x.client_id, id: x.id, dados: x.dados })));
      for (const r of resultados) {
        const item = lote.find((x) => x.seq === r.op_id);
        if (!item) continue;
        if (r.ok) { await removerDaFila(item.seq); enviadas++; continue; }
        // "aguardar": depende de outro envio ainda na fila → tenta na próxima vez sem marcar erro.
        await atualizarNaFila({ ...item, tentativas: item.tentativas + 1, erro: r.aguardar ? null : r.erro });
      }
    }
  } catch (e) {
    if (e?.status === 0) return { enviadas, ...(await resumoFila(usuarioId)), semRede: true };
    throw e;
  }
  return { enviadas, ...(await resumoFila(usuarioId)), semRede: false };
}

/** pendentes/falhas desta pessoa; deOutros = registos de outra pessoa guardados neste aparelho. */
export async function resumoFila(usuarioId) {
  const todos = (await listarFila()).filter((i) => !i.descartado);
  const meus = todos.filter(daPessoa(usuarioId));
  return { pendentes: meus.length, deOutros: todos.length - meus.length, falhas: meus.filter((i) => i.erro).map((i) => ({ seq: i.seq, recurso: i.recurso, erro: i.erro })) };
}

/** Tira da fila uma operação recusada pelo servidor (fica marcada, não se perde do aparelho). */
export async function descartarOperacao(seq) {
  const item = (await listarFila()).find((i) => i.seq === seq);
  if (item) await atualizarNaFila({ ...item, descartado: true });
}
