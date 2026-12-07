// Serviço genérico de registros. Toda gravação de qualquer módulo passa por aqui:
// validação, isolamento por empresa, integridade referencial, unicidade, versão,
// auditoria e os ganchos (regras) declarados por cada recurso.
//
// Ganchos disponíveis em def.regras (todos opcionais):
//   semEmpresa(final)            -> true se o registro não pertence a empresa (ex.: admin)
//   antesDeGravar(ctx)           -> ajusta ctx.valores/ctx.final ou preenche ctx.erros (criar e editar)
//   aoCriar(ctx)                 -> completa ctx.registro antes de inserir; o objeto devolvido vai na resposta
//   antesDeArquivar(ctx)         -> pode impedir com ctx.falhar()
//   depois(ctx)                  -> efeitos após gravar; ctx.acao: criar|editar|arquivar|restaurar|excluir
import type { AcaoGravada, ContextoBase, Dados, Erros, Registro, ResultadoAcao, Servicos, Usuario, Valor } from '../tipos.ts';
import { recursoInquilino } from '../registro.ts';
import { validarRegistro } from '../validacao.ts';
import { pode, ehAdmin } from '../permissoes.ts';
import { chaveBusca, vazio } from '../texto.ts';
import { ErroHttp, invalido, semPermissao } from './http.ts';
import { novoId, type StoreSqlite } from './store-sqlite.ts';
import { criarLeitura, type RegistroPublico, type Uso } from './leitura.ts';
import type { Auditoria } from './auditoria.ts';

export interface OpcoesGravacao {
  /** Só valida e devolve o resultado, sem gravar (importação de planilhas). */
  simular?: boolean;
  requestId?: string | null;
  /**
   * Campos controlados pelo servidor (ex.: estado, número, origem) gravados depois da validação.
   * Só serviços de servidor o usam; a interface nunca o envia.
   */
  definir?: Dados;
  /**
   * Registo derivado de uma operação já autorizada (ex.: a entrega de um pedido confirmado): não exige a
   * permissão do recurso, mas mantém a empresa, as regras, a auditoria e o histórico.
   */
  porServico?: boolean;
}

type ResultadoGravacao = RegistroPublico & Dados;

const texto = (v: Valor): string => (typeof v === 'object' && v !== null ? '' : String(v ?? ''));

export function criarRegistros({ store, auditoria, servicos }: { store: StoreSqlite; auditoria: Auditoria; servicos: () => Servicos }) {
  const leitura = criarLeitura({ store });
  const { def, exigir, publico, titulo, obterNoEscopo, enriquecer, usos } = leitura;

  /** Contexto entregue aos ganchos dos módulos. */
  function contexto<E extends object>(usuario: Usuario, recurso: string, extra: E): ContextoBase & E {
    return {
      usuario,
      recurso,
      servicos: servicos(),
      pode: (acao: string, chave: string) => pode(usuario, acao, chave),
      falhar: (status: number, mensagem: string): never => { throw new ErroHttp(status, mensagem); },
      ...extra,
    };
  }

  function resolverEmpresa(usuario: Usuario, nome: string, entrada: Dados, atual: Registro | null, final: Dados, erros: Erros): string | null | undefined {
    const d = def(nome);
    if (!d.porEmpresa) return undefined;
    if (d.regras.semEmpresa?.(final)) return null;
    if (!ehAdmin(usuario)) return usuario.empresa_id ?? null;
    const pedida = entrada.empresa_id !== undefined ? entrada.empresa_id : atual?.empresa_id;
    if (atual?.empresa_id && pedida !== atual.empresa_id) {
      erros.empresa_id = 'A empresa de um registro não pode ser alterada.';
      return atual.empresa_id;
    }
    const e = pedida ? store.obter(recursoInquilino(), texto(pedida)) : null;
    if (!e || e.arquivado) {
      erros.empresa_id = 'Escolha uma empresa ativa.';
      return null;
    }
    return e.id;
  }

  function validarRefs(nome: string, final: Dados, empresaId: string | null | undefined, erros: Erros): void {
    for (const c of def(nome).campos) {
      if (c.tipo !== 'ref' || !c.ref || vazio(final[c.nome]) || erros[c.nome]) continue;
      const destino = def(c.ref);
      const alvo = store.obter(c.ref, texto(final[c.nome]));
      const rotulo = destino.singular.toLowerCase();
      if (!alvo || alvo.arquivado) { erros[c.nome] = `Escolha um(a) ${rotulo} existente.`; continue; }
      if (destino.porEmpresa && alvo.empresa_id !== empresaId) { erros[c.nome] = `O(a) ${rotulo} pertence a outra empresa.`; continue; }
      for (const [k, lista] of Object.entries(c.refFiltro ?? {})) {
        if (!lista.includes(alvo[k])) erros[c.nome] = `${titulo(c.ref, alvo)} não pode ser ${c.rotulo.toLowerCase()}.`;
      }
    }
  }

  function validarUnicos(nome: string, final: Dados, id: string | null, empresaId: string | null | undefined, erros: Erros): void {
    const d = def(nome);
    for (const grupo of d.unicos) {
      const valores = grupo.map((c) => chaveBusca(texto(final[c])));
      const [primeiro] = grupo;
      if (!primeiro || valores.some((v) => !v)) continue;
      const conflito = store.todos(nome).find((r) => r.id !== id
        && (d.unicosGlobais || !d.porEmpresa || r.empresa_id === empresaId)
        && grupo.every((c, i) => chaveBusca(texto(r[c])) === valores[i]));
      if (conflito) erros[primeiro] = `Já existe outro registro com este valor: ${titulo(nome, conflito)}${conflito.arquivado ? ' (arquivado)' : ''}.`;
    }
  }

  /** Validação completa partilhada por criar e atualizar. */
  function preparar(usuario: Usuario, nome: string, entrada: Dados, atual: Registro | null, definir: Dados = {}): { valores: Dados; empresaId: string | null | undefined } {
    const { valores, erros } = validarRegistro(nome, entrada, { atual, podeAdmin: ehAdmin(usuario) });
    const final: Dados = { ...(atual ?? {}), ...valores, ...definir };
    def(nome).regras.antesDeGravar?.(contexto(usuario, nome, { atual, valores, final, erros, entrada, definir }));
    const empresaId = resolverEmpresa(usuario, nome, entrada, atual, final, erros);
    validarRefs(nome, final, empresaId, erros);
    validarUnicos(nome, final, atual?.id ?? null, empresaId, erros);
    if (Object.keys(erros).length) throw invalido(erros);
    return { valores, empresaId };
  }

  /** Fotografia da versão (sem campos secretos) no histórico imutável. */
  const versionar = (usuario: Usuario, nome: string, registro: Registro, requestId: string | null = null) => store.inserir('historico_registros', {
    recurso: nome, registro_id: registro.id, versao: registro.versao, dados: publico(nome, registro),
    em: registro.atualizado_em ?? new Date().toISOString(), usuario_id: usuario.id ?? null, request_id: requestId,
  });

  const carimbo = (usuario: Usuario, atual: Registro | null) => ({ versao: (atual?.versao ?? 0) + 1, atualizado_em: new Date().toISOString(), atualizado_por: usuario.id });
  const depois = (usuario: Usuario, nome: string, acao: AcaoGravada, registro: Registro, atual: Registro | null = null) =>
    def(nome).regras.depois?.(contexto(usuario, nome, { acao, registro, atual }));

  /** Para operações de serviço: basta o registro ser da empresa do usuário (sem a restrição extra "escopo"). */
  function obterDaEmpresa(usuario: Usuario, nome: string, id: string): Registro {
    const r = store.obter(nome, String(id ?? ''));
    if (!r || (!ehAdmin(usuario) && r.empresa_id !== usuario.empresa_id)) throw new ErroHttp(404, `${def(nome).singular} não encontrado(a).`);
    return r;
  }

  /** Só aceita campos declarados no recurso (nunca id, empresa, versão…). */
  function camposDefinidos(nome: string, definir: Dados | undefined): Dados {
    const nomes = new Set(def(nome).campos.map((c) => c.nome));
    for (const k of Object.keys(definir ?? {})) if (!nomes.has(k)) throw new Error(`definir: campo desconhecido ${nome}.${k}`);
    return definir ?? {};
  }

  function criar(usuario: Usuario, nome: string, entrada: Dados = {}, { simular = false, requestId = null, definir = {}, porServico = false }: OpcoesGravacao = {}): ResultadoGravacao {
    const d = def(nome);
    if (!porServico) exigir(usuario, 'criar', nome);
    const { valores, empresaId } = preparar(usuario, nome, entrada, null, definir);
    const registro: Registro = {
      ...valores,
      id: novoId(),
      ...(d.porEmpresa ? { empresa_id: empresaId ?? null } : {}),
      arquivado: false,
      criado_em: new Date().toISOString(),
      criado_por: usuario.id,
      ...carimbo(usuario, null),
      ...camposDefinidos(nome, definir),
    };
    const extras = d.regras.aoCriar?.(contexto(usuario, nome, { registro, simular })) ?? {};
    if (simular) return publico(nome, registro);
    store.transacao(() => {
      store.inserir(nome, registro);
      auditoria.registrar({ usuario, acao: 'criar', recurso: nome, registro, requestId });
      versionar(usuario, nome, registro, requestId);
      depois(usuario, nome, 'criar', registro);
    });
    const [enriquecido] = enriquecer(nome, [registro]);
    return { ...(enriquecido ?? publico(nome, registro)), ...extras };
  }

  function atualizar(usuario: Usuario, nome: string, id: string, entrada: Dados = {}, { simular = false, requestId = null, definir = {}, porServico = false }: OpcoesGravacao = {}): ResultadoGravacao {
    const d = def(nome);
    if (!porServico) exigir(usuario, 'editar', nome);
    const atual = porServico ? obterDaEmpresa(usuario, nome, id) : obterNoEscopo(usuario, nome, id);
    if (atual.arquivado) throw new ErroHttp(409, 'Restaure o registro antes de editar.');
    if (entrada.versao !== undefined && Number(entrada.versao) !== atual.versao) {
      throw new ErroHttp(409, 'Este registro foi alterado por outra pessoa. Recarregue a página e tente de novo.');
    }
    const { valores, empresaId } = preparar(usuario, nome, entrada, atual, definir);
    const novo: Registro = { ...atual, ...valores, ...camposDefinidos(nome, definir), id: atual.id, ...(d.porEmpresa ? { empresa_id: empresaId ?? null } : {}) };
    const mudou = novo.empresa_id !== atual.empresa_id
      || d.campos.some((c) => JSON.stringify(novo[c.nome] ?? null) !== JSON.stringify(atual[c.nome] ?? null));
    if (!mudou || simular) return { ...publico(nome, novo), _sem_alteracao: !mudou };
    Object.assign(novo, carimbo(usuario, atual));
    store.transacao(() => {
      store.substituir(nome, novo);
      auditoria.registrar({ usuario, acao: 'editar', recurso: nome, registro: novo, antes: atual, requestId });
      versionar(usuario, nome, novo, requestId);
      depois(usuario, nome, 'editar', novo, atual);
    });
    const [enriquecido] = enriquecer(nome, [novo]);
    return enriquecido ?? publico(nome, novo);
  }

  function arquivar(usuario: Usuario, nome: string, id: string): RegistroPublico & { _usos?: Uso[] } {
    exigir(usuario, 'arquivar', nome);
    const atual = obterNoEscopo(usuario, nome, id);
    if (atual.arquivado) return publico(nome, atual);
    def(nome).regras.antesDeArquivar?.(contexto(usuario, nome, { atual }));
    const novo: Registro = { ...atual, arquivado: true, ...carimbo(usuario, atual) };
    store.transacao(() => {
      store.substituir(nome, novo);
      auditoria.registrar({ usuario, acao: 'arquivar', recurso: nome, registro: novo });
      versionar(usuario, nome, novo);
      depois(usuario, nome, 'arquivar', novo, atual);
    });
    return { ...publico(nome, novo), _usos: usos(nome, novo.id) };
  }

  function restaurar(usuario: Usuario, nome: string, id: string): RegistroPublico {
    exigir(usuario, 'arquivar', nome);
    const atual = obterNoEscopo(usuario, nome, id);
    if (!atual.arquivado) return publico(nome, atual);
    if (def(nome).porEmpresa && atual.empresa_id) {
      const e = store.obter(recursoInquilino(), atual.empresa_id);
      if (!e || e.arquivado) throw new ErroHttp(409, 'Restaure primeiro a empresa deste registro.');
    }
    const erros: Erros = {};
    validarUnicos(nome, atual, atual.id, atual.empresa_id, erros);
    if (Object.keys(erros).length) throw invalido(erros, 'Já existe um registro ativo com os mesmos dados.');
    const novo: Registro = { ...atual, arquivado: false, ...carimbo(usuario, atual) };
    store.transacao(() => {
      store.substituir(nome, novo);
      auditoria.registrar({ usuario, acao: 'restaurar', recurso: nome, registro: novo });
      versionar(usuario, nome, novo);
      depois(usuario, nome, 'restaurar', novo, atual);
    });
    return publico(nome, novo);
  }

  function excluir(usuario: Usuario, nome: string, id: string): { ok: true } {
    exigir(usuario, 'excluir', nome);
    const atual = obterNoEscopo(usuario, nome, id);
    if (!atual.arquivado) throw new ErroHttp(409, 'Arquive o registro antes de excluir definitivamente.');
    if (atual.id === usuario.id) throw new ErroHttp(409, 'Não pode excluir o próprio acesso.');
    const emUso = usos(nome, atual.id, { incluirArquivados: true });
    if (emUso.length) throw new ErroHttp(409, `Ainda está em uso: ${emUso.map((u) => `${u.total} em ${u.rotulo}`).join(', ')}.`);
    store.transacao(() => {
      depois(usuario, nome, 'excluir', atual, atual); // antes de remover: ex.: fechar sessões ligadas
      store.remover(nome, atual.id);
      auditoria.registrar({ usuario, acao: 'excluir', recurso: nome, registro: atual });
    });
    return { ok: true };
  }

  /** Ações próprias declaradas pelo recurso (def.acoes), ex.: redefinir senha. */
  function executarAcao(usuario: Usuario, nome: string, id: string, chave: string): ResultadoAcao {
    const acao = def(nome).acoes.find((a) => a.chave === chave);
    if (!acao) throw new ErroHttp(404, 'Ação inexistente.');
    exigir(usuario, acao.permissao ?? 'editar', nome);
    const registro = obterNoEscopo(usuario, nome, id);
    if (acao.visivel && !acao.visivel(registro, usuario)) throw semPermissao();
    return store.transacao(() => acao.executar(contexto(usuario, nome, { registro })) ?? { ok: true });
  }

  return { ...leitura, criar, atualizar, arquivar, restaurar, excluir, executarAcao };
}

export type Registros = ReturnType<typeof criarRegistros>;
