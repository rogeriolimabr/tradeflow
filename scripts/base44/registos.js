// Gravação usada pela importação do Base44: cada registro entra com histórico (versão 1),
// auditoria (ação "importar") e a ligação ao original em origem_externa — tudo na mesma transação.
import crypto from 'node:crypto';

export function criarGravador(store, auditoria, { requestId }) {
  const SISTEMA = { id: null, nome: 'importação Base44', papel: 'admin', ativo: true };
  const ja = new Map();
  for (const r of store.db.prepare('SELECT entidade, origem_id, situacao, registro_id FROM origem_externa WHERE sistema = ?').all('base44')) {
    ja.set(`${r.entidade}|${r.origem_id}`, r);
  }
  const resumo = {};
  const contar = (entidade, situacao) => {
    resumo[entidade] ??= { IMPORTADO: 0, REUTILIZADO: 0, NAO_IMPORTADO: 0, JA_EXISTIA: 0 };
    resumo[entidade][situacao]++;
  };
  const inserirOrigem = store.db.prepare(`INSERT INTO origem_externa (sistema, entidade, origem_id, recurso, registro_id, situacao, motivo, dados, importado_em)
    VALUES ('base44', ?, ?, ?, ?, ?, ?, ?, ?)`);

  /** Já foi tratado numa importação anterior? Devolve a linha de origem_externa. */
  function anterior(entidade, origemId) {
    const r = ja.get(`${entidade}|${origemId}`);
    if (r) contar(entidade, 'JA_EXISTIA');
    return r ?? null;
  }

  function origem(entidade, origemId, { recurso = null, registroId = null, situacao, motivo = null, dados }) {
    inserirOrigem.run(entidade, String(origemId), recurso, registroId, situacao, motivo, JSON.stringify(dados), new Date().toISOString());
    ja.set(`${entidade}|${origemId}`, { entidade, origem_id: origemId, situacao, registro_id: registroId });
    contar(entidade, situacao);
  }

  /** Insere um registro novo (com id do Base44 quando livre) + histórico + auditoria + origem. */
  function inserir(recurso, registro, { entidade, origemId, dados, criadoEm }) {
    const em = criadoEm ?? new Date().toISOString();
    const id = registro.id && !store.obter(recurso, registro.id) ? registro.id : crypto.randomBytes(12).toString('hex');
    const final = store.inserir(recurso, {
      ...registro, id, versao: 1, arquivado: !!registro.arquivado,
      criado_em: em, criado_por: null, atualizado_em: em, atualizado_por: null,
    });
    store.inserir('historico_registros', { recurso, registro_id: id, versao: 1, dados: final, em, usuario_id: null, request_id: requestId });
    auditoria.registrar({ usuario: SISTEMA, acao: 'importar', recurso, registro: final, requestId });
    origem(entidade, origemId, { recurso, registroId: id, situacao: 'IMPORTADO', dados });
    return final;
  }

  return { anterior, origem, inserir, resumo };
}

/** Data/hora do Base44 (UTC sem "Z") → ISO. */
export const isoBase44 = (v) => (v ? new Date(/Z$|[+-]\d\d:\d\d$/.test(v) ? v : `${v}Z`).toISOString() : null);
export const numeroOuNulo = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
export const textoOuNulo = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
export const dataOuNula = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? v : null);
