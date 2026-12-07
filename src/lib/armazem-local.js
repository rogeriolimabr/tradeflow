// Armazenamento local do navegador (IndexedDB) para funcionar sem internet.
// Genérico: uma fila de operações por ordem de chegada e uma cache chave → valor.
// Se o IndexedDB não existir (navegador muito antigo / modo privado), cai para memória.

const BASE = 'tradeflow-local';
const FILA = 'fila';
const CACHE = 'cache';
let promessa = null;
const memoria = { fila: new Map(), cache: new Map(), seq: 0 };

function abrir() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  promessa ??= new Promise((resolve) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      if (!db.objectStoreNames.contains(FILA)) db.createObjectStore(FILA, { keyPath: 'seq', autoIncrement: true });
      if (!db.objectStoreNames.contains(CACHE)) db.createObjectStore(CACHE);
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => resolve(null);
  });
  return promessa;
}

async function pedido(loja, modo, fazer) {
  const db = await abrir();
  if (!db) return fazer(null);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(loja, modo);
    const r = fazer(tx.objectStore(loja));
    tx.oncomplete = () => resolve(r?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export async function lerCache(chave) {
  if (!(await abrir())) return memoria.cache.get(chave) ?? null;
  return (await pedido(CACHE, 'readonly', (s) => s.get(chave))) ?? null;
}

export async function guardarCache(chave, valor) {
  if (!(await abrir())) return void memoria.cache.set(chave, valor);
  await pedido(CACHE, 'readwrite', (s) => s.put(valor, chave));
}

/** Acrescenta uma operação ao fim da fila. Devolve o número de sequência. */
export async function enfileirar(item) {
  if (!(await abrir())) {
    const seq = ++memoria.seq;
    memoria.fila.set(seq, { ...item, seq });
    return seq;
  }
  return pedido(FILA, 'readwrite', (s) => s.add({ ...item, criado_em: new Date().toISOString() }));
}

export async function listarFila() {
  if (!(await abrir())) return [...memoria.fila.values()];
  return (await pedido(FILA, 'readonly', (s) => s.getAll())) ?? [];
}

export async function atualizarNaFila(item) {
  if (!(await abrir())) return void memoria.fila.set(item.seq, item);
  await pedido(FILA, 'readwrite', (s) => s.put(item));
}

export async function removerDaFila(seq) {
  if (!(await abrir())) return void memoria.fila.delete(seq);
  await pedido(FILA, 'readwrite', (s) => s.delete(seq));
}
