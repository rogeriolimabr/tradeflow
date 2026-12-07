// Sincronização do telemóvel (offline-first). O aparelho guarda as operações numa fila e envia-as
// quando há rede. Cada operação traz um client_id gerado no aparelho:
//   · reenviar a mesma operação devolve o registro já criado (nunca duplica);
//   · referências a registros criados offline usam "cli:<client_id>" e são resolvidas aqui.
// Cada operação é gravada na sua própria transação (com auditoria e histórico, pelo serviço registros).

import { RECURSOS } from '../../../nucleo/registro.ts';
import { ErroHttp, ehErroHttp } from '../../../nucleo/servidor/http.ts';

export const RECURSOS_SINCRONIZAVEIS = ['visitas', 'levantamentos', 'fotos_visita', 'ponto'];
export const MAX_OPERACOES = 200;
const PREFIXO_CLIENTE = 'cli:';
const CLIENT_ID = /^[A-Za-z0-9_-]{8,64}$/;

export function criarSincronizacao({ store, registros }) {
  const porClientId = (usuario, recurso, clientId) => store.todos(recurso)
    .find((r) => r.client_id === clientId && (r.empresa_id === usuario.empresa_id || !usuario.empresa_id)) ?? null;

  /** Troca "cli:<client_id>" pelo id real nos campos de referência. */
  function resolverReferencias(usuario, recurso, dados) {
    const out = { ...dados };
    for (const c of RECURSOS[recurso].campos) {
      const v = out[c.nome];
      if (c.tipo !== 'ref' || typeof v !== 'string' || !v.startsWith(PREFIXO_CLIENTE)) continue;
      const alvo = porClientId(usuario, c.ref, v.slice(PREFIXO_CLIENTE.length));
      if (!alvo) throw new ErroHttp(409, `${RECURSOS[c.ref].singular} ainda não sincronizado(a).`, { aguardar: true });
      out[c.nome] = alvo.id;
    }
    return out;
  }

  function executar(usuario, op) {
    const recurso = String(op?.recurso ?? '');
    if (!RECURSOS_SINCRONIZAVEIS.includes(recurso)) throw new ErroHttp(400, 'Recurso não sincronizável.');
    const dados = op.dados && typeof op.dados === 'object' ? op.dados : {};
    if (op.acao === 'criar') {
      const clientId = String(op.client_id ?? '');
      if (!CLIENT_ID.test(clientId)) throw new ErroHttp(400, 'client_id inválido.');
      const existente = porClientId(usuario, recurso, clientId);
      if (existente) return { id: existente.id, repetido: true };
      const criado = registros.criar(usuario, recurso, { ...resolverReferencias(usuario, recurso, dados), client_id: clientId });
      return { id: criado.id };
    }
    if (op.acao === 'editar') {
      let id = op.id;
      if (typeof id === 'string' && id.startsWith(PREFIXO_CLIENTE)) {
        id = porClientId(usuario, recurso, id.slice(PREFIXO_CLIENTE.length))?.id;
        if (!id) throw new ErroHttp(409, 'O registro ainda não foi sincronizado.', { aguardar: true });
      }
      const { client_id: _ignorado, ...resto } = resolverReferencias(usuario, recurso, dados);
      return { id: registros.atualizar(usuario, recurso, String(id ?? ''), resto).id };
    }
    throw new ErroHttp(400, 'Ação inválida.');
  }

  /** Executa as operações por ordem e devolve o resultado de cada uma (uma falha não trava as outras). */
  function sincronizar(usuario, operacoes) {
    if (!Array.isArray(operacoes)) throw new ErroHttp(400, 'Envie uma lista de operações.');
    if (operacoes.length > MAX_OPERACOES) throw new ErroHttp(413, `No máximo ${MAX_OPERACOES} operações por envio.`);
    return {
      resultados: operacoes.map((op) => {
        try {
          return { op_id: op?.op_id ?? null, ok: true, ...executar(usuario, op) };
        } catch (e) {
          if (!ehErroHttp(e)) throw e;
          return { op_id: op?.op_id ?? null, ok: false, status: e.status, erro: e.message, ...(e.detalhes ?? {}) };
        }
      }),
    };
  }

  return { sincronizar };
}
