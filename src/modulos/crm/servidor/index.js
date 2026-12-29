// Parte de servidor do CRM: o que os outros módulos (QUERO, KubuKa) usam para nunca duplicar
// clientes e para escrever no histórico do cliente.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { procurarCliente } from '../regras.js';
import { consultaMarketing, ErroMarketingPortal } from '../portal-marketing.ts';
import { decidirImportacao } from '../importacao-salao.ts';
import { acessoPortal, moduloPermitido, contaVisivelPortal } from '../portal-cliente.ts';
import { prepararAuditoria, decidirPublicacao, resumoAuditoria, ErroAuditoria } from '../auditoria-edicao.ts';
import { novoId } from '../../../nucleo/servidor/store-sqlite.ts';

/** Campos de sistema que nunca entram no snapshot da auditoria. */
const CAMPOS_SISTEMA = new Set(['id', 'versao', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por', 'arquivado', 'empresa_id']);

/** Papel do utilizador → função que o portal entende. */
const FUNCAO_PORTAL = { admin: 'ADMIN', cliente: 'CLIENTE' };

export function criarServidorCrm({ store, registros }) {
  /**
   * Cliente por telefone ou NIF na empresa. Existe → REUTILIZA. Não existe → cria (com a origem indicada).
   * Telefone de um cliente e NIF de outro → recusa (fusão manual no CRM).
   */
  function obterOuCriarCliente(usuario, empresaId, dados, { origem, requestId } = {}) {
    if (!dados?.telefone && !dados?.nif) throw new ErroHttp(422, 'Indique o telefone ou o NIF do cliente.');
    const daEmpresa = store.todos('crm_clientes').filter((c) => c.empresa_id === empresaId);
    const { cliente, conflito } = procurarCliente(daEmpresa, dados);
    if (conflito) throw new ErroHttp(409, `O telefone e o NIF pertencem a clientes diferentes (${conflito.map((c) => c.nome).join(' / ')}). Junte-os no CRM antes de continuar.`);
    if (cliente) {
      if (cliente.arquivado) throw new ErroHttp(409, `O cliente "${cliente.nome}" está arquivado: restaure-o no CRM.`);
      return { cliente, reutilizado: true };
    }
    const novo = registros.criar(usuario, 'crm_clientes', { ...dados, empresa_id: empresaId, status: dados.status ?? 'ATIVO' }, { porServico: true, requestId, definir: { origem } });
    return { cliente: novo, reutilizado: false };
  }

  /** Acrescenta um evento ao histórico do cliente. O mesmo evento de origem nunca é registado duas vezes. */
  function registrarInteracao(usuario, { empresaId, clienteId, tipo, origem, recurso, referenciaId, resumo, valorKz = null, em = null }, { requestId } = {}) {
    const existente = store.todos('crm_interacoes').find((i) => i.origem_modulo === origem && i.referencia_recurso === recurso && i.referencia_id === referenciaId && i.tipo === tipo);
    if (existente) return existente;
    return registros.criar(usuario, 'crm_interacoes', { cliente_id: clienteId, tipo, resumo, valor_kz: valorKz, em: em ?? new Date().toISOString(), empresa_id: empresaId }, {
      porServico: true, requestId, definir: { origem_modulo: origem, referencia_recurso: recurso, referencia_id: referenciaId },
    });
  }

  /**
   * Portal do cliente: liga as regras de portal-cliente.ts aos dados. O perfil cliente só vê a conta ligada ao seu utilizador;
   * a administração pode pré-visualizar qualquer conta (pedido.preview + conta_id). Devolve a ficha pública da conta e os módulos
   * permitidos; com `modulo`, recusa se a conta estiver inativa ou o módulo não for visível. Nunca devolve custos nem notas internas.
   */
  function portalConta(usuario, pedido = {}) {
    const previa = pedido.preview === true || pedido.modo === 'preview'; // #200: as regras aceitam as duas formas
    const conta = pedido.conta_id || usuario.conta_contratante_id
      ? store.obter('contas_contratantes', String(previa ? pedido.conta_id : usuario.conta_contratante_id ?? '')) ?? null
      : null;
    const perfil = { funcao: FUNCAO_PORTAL[usuario.papel] ?? 'OUTRO', conta_contratante_id: usuario.conta_contratante_id ?? null, is_teste: conta?.is_teste === true };
    const visiveis = String(conta?.modulos_visiveis ?? '').split(',').map((m) => m.trim()).filter(Boolean); // texto no recurso; vazio = todos
    const contaOk = conta && !conta.arquivado && (ehAdmin(usuario) || conta.empresa_id === usuario.empresa_id)
      ? { id: String(conta.id), nome: conta.nome, nif: conta.nif, email: conta.email, telefone: conta.telefone, endereco: conta.endereco, status: String(conta.status ?? 'ATIVO'),
        is_teste: conta.is_teste === true, ocultar_valores: conta.ocultar_valores === true, modulos_visiveis: visiveis.length ? visiveis : null }
      : null;
    const acesso = acessoPortal(ehAdmin(usuario), perfil, pedido, contaOk);
    if (!acesso.ok) throw new ErroHttp(acesso.status, acesso.motivo);
    if (pedido.modulo) {
      const m = moduloPermitido(acesso, String(contaOk.status), String(pedido.modulo));
      if (!m.ok) throw new ErroHttp(m.status, m.motivo);
    }
    return { conta: contaVisivelPortal(acesso, contaOk), modulos: acesso.modulos, preview: acesso.preview };
  }

  /**
   * Portal · módulo vendas (T58e, réplica de olivePortalSales): as vendas dos clientes ligados à conta (crm_clientes.conta_contratante_id).
   * Passa por portalConta (acesso, conta ativa, módulo visível); devolve só número, cliente, data e estado, e os valores só se a conta
   * não os oculta. Nunca devolve vendedor, motivos nem notas internas.
   */
  function portalVendas(usuario, pedido = {}) {
    const { conta } = portalConta(usuario, { ...pedido, modulo: 'vendas' });
    const clientes = new Set(store.todos('crm_clientes').filter((c) => !c.arquivado && c.conta_contratante_id === conta.id).map((c) => c.id));
    const vendas = store.todos('quero_vendas')
      .filter((v) => !v.arquivado && clientes.has(v.cliente_id))
      .sort((a, b) => String(b.data ?? '').localeCompare(String(a.data ?? '')))
      .map((v) => ({
        numero: v.numero, cliente_nome: v.cliente_nome, data: v.data, status: v.status,
        ...(conta.ocultar_valores ? {} : { valor_liquido: v.valor_liquido, valor_reconhecido: v.valor_reconhecido, valor_cancelado: v.valor_cancelado }),
      }));
    return { conta_id: conta.id, valores_ocultos: conta.ocultar_valores === true, vendas };
  }

  /** Clientes (ativos) ligados à conta do portal, por id → nome. Base das consultas por módulo. */
  function clientesDaConta(conta) {
    return new Map(store.todos('crm_clientes').filter((c) => !c.arquivado && c.conta_contratante_id === conta.id).map((c) => [c.id, c.nome]));
  }

  /**
   * Portal · módulo pedidos (T58f): os pedidos QUERO dos clientes da conta, sem rascunhos. Só número, cliente, estado, datas e morada;
   * nunca vendedor, aprovador, motivos nem observações internas. Passa por portalConta (acesso, conta ativa, módulo visível).
   */
  function portalPedidos(usuario, pedido = {}) {
    const { conta } = portalConta(usuario, { ...pedido, modulo: 'pedidos' });
    const clientes = clientesDaConta(conta);
    const pedidos = store.todos('quero_pedidos')
      .filter((p) => !p.arquivado && p.status !== 'RASCUNHO' && clientes.has(p.cliente_id))
      .sort((a, b) => String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')))
      .map((p) => ({ numero: p.numero, cliente_nome: clientes.get(p.cliente_id), status: p.status, criado_em: p.criado_em, confirmado_em: p.confirmado_em, data_vencimento: p.data_vencimento, endereco_entrega: p.endereco_entrega }));
    return { conta_id: conta.id, pedidos };
  }

  /**
   * Portal · módulo entregas (T58g): as entregas KubuKa dos clientes da conta. Só número, cliente, estado e datas; nunca motorista,
   * viatura, coordenadas, comprovativo, recebedor nem motivos. Passa por portalConta.
   */
  function portalEntregas(usuario, pedido = {}) {
    const { conta } = portalConta(usuario, { ...pedido, modulo: 'entregas' });
    const clientes = clientesDaConta(conta);
    const entregas = store.todos('kubuka_entregas')
      .filter((e) => !e.arquivado && clientes.has(e.cliente_id))
      .sort((a, b) => String(b.data_prevista ?? '').localeCompare(String(a.data_prevista ?? '')))
      .map((e) => ({ numero: e.numero, cliente_nome: clientes.get(e.cliente_id), status: e.status, data_prevista: e.data_prevista, saida_em: e.saida_em, entregue_em: e.entregue_em, endereco_entrega: e.endereco_entrega }));
    return { conta_id: conta.id, entregas };
  }

  /**
   * Portal · módulo lojas (T58n, réplica de portalLegacy.lojas): os clientes (PDV) da conta. Só código, nome, tipo, morada, cidade,
   * situação e se o GPS está confirmado; nunca telefone, NIF, e-mail, vendedor, supervisor, coordenadas nem observações.
   */
  function portalLojas(usuario, pedido = {}) {
    const { conta } = portalConta(usuario, { ...pedido, modulo: 'lojas' });
    const lojas = store.todos('crm_clientes')
      .filter((c) => !c.arquivado && c.conta_contratante_id === conta.id)
      .sort((a, b) => String(a.nome ?? '').localeCompare(String(b.nome ?? '')))
      .map((c) => ({ codigo: c.codigo ?? null, nome: c.nome, tipo: c.tipo ?? null, endereco: c.endereco ?? null, cidade: c.municipio ?? null, status: c.status, gps_confirmado: c.latitude != null && c.longitude != null }));
    return { conta_id: conta.id, lojas };
  }

  /**
   * Portal, módulo marketing (réplica de portalMarketing): autoriza por portalConta (módulo `marketing`), lê só campanhas, publicações
   * ou influenciadores da conta e do ambiente dela, sem arquivados, e devolve só colunas públicas (nunca orçamento nem fee).
   */
  function portalMarketing(usuario, pedido = {}) {
    const { sub, status, aprovada, campanha_id, id, pesquisa, ...acesso } = pedido;
    const base = portalConta(usuario, { ...acesso, modulo: 'marketing' });
    const contaId = base.conta.id;
    const teste = base.conta.is_teste === true;
    const recurso = { campanhas: 'crm_campanhas', publicacoes: 'crm_publicacoes', influencers: 'crm_influencers' }[sub ?? 'publicacoes'];
    if (!recurso) throw new ErroHttp(400, 'Consulta de marketing inválida');
    const da = (r) => store.todos(r).filter((l) => !l.arquivado && l.conta_contratante_id === contaId && (l.is_teste === true) === teste);
    try {
      return { conta_id: contaId, ...consultaMarketing({ sub, status, aprovada, campanha_id, id, pesquisa }, da(recurso), da('crm_campanhas')) };
    } catch (e) {
      if (e instanceof ErroMarketingPortal) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }

  /**
   * Importação de salões sem duplicar (T62d, réplica de importarSalaoOlive): usa decidirImportacao sobre os clientes da empresa.
   * Duplicado (telefone, ou nome + bairro) → só preenche o que estava vazio; senão cria um PROSPECT do tipo salão, origem IMPORTACAO.
   * As permissões são as do recurso (criar/editar clientes); duplicado arquivado → 409 (restaurar no CRM). `potencial_comercial`
   * não existe em crm_clientes e não se inventa: fica fora (o texto de produtos não é gravado).
   */
  function importarSalao(usuario, entrada = {}) {
    const empresaId = ehAdmin(usuario) ? entrada.empresa_id : usuario.empresa_id;
    if (!empresaId) throw new ErroHttp(422, 'Indique a empresa.');
    if (!entrada.nome && !entrada.telefone) throw new ErroHttp(422, 'Indique o nome ou o telefone do salão.');
    const { empresa_id: _e, ...salao } = entrada;
    // Segurança (#244): importar cria ou completa clientes; exige as duas permissões e só vê duplicados do escopo do utilizador.
    registros.exigir(usuario, 'criar', 'crm_clientes');
    registros.exigir(usuario, 'editar', 'crm_clientes');
    const visivel = (c) => { try { registros.obterNoEscopo(usuario, 'crm_clientes', c.id); return true; } catch { return false; } };
    const daEmpresa = store.todos('crm_clientes').filter((c) => c.empresa_id === empresaId && visivel(c));
    const decisao = decidirImportacao(daEmpresa, salao);
    if (decisao.acao === 'atualizar') {
      if (decisao.existente.arquivado) throw new ErroHttp(409, `O cliente "${decisao.existente.nome}" está arquivado: restaure-o no CRM.`);
      const { potencial_comercial: _p, ...patch } = decisao.patch;
      if (Object.keys(patch).length === 0) return { acao: 'igual', cliente: registros.publico('crm_clientes', decisao.existente) };
      return { acao: 'atualizado', cliente: registros.atualizar(usuario, 'crm_clientes', decisao.existente.id, { ...patch, versao: decisao.existente.versao }) };
    }
    if (!salao.nome) throw new ErroHttp(422, 'Indique o nome do salão.');
    const { produtos: _pr, potencial_comercial: _pc, ...campos } = salao;
    const novo = registros.criar(usuario, 'crm_clientes', { ...campos, empresa_id: empresaId, tipo: 'SALAO_BELEZA', status: 'PROSPECT' }, { definir: { origem: 'IMPORTACAO' } });
    return { acao: 'criado', cliente: novo };
  }

  /**
   * Abordar estabelecimento em rota de prospeção (T57g, réplica de rotaOlive `abordar`): só rotas PROSPECCAO/MISTA já INICIADAS e da
   * carteira de quem aborda. Reutiliza o cliente indicado (no escopo) ou cria um PROSPECT; duplicado (telefone, ou nome + bairro)
   * recusa 409 salvo `forcar_novo`. Regista a paragem como tarefa CONCLUIDA ligada à rota (data e vendedor são os da rota). Reenvio
   * do mesmo estabelecimento na rota devolve a abordagem existente (idempotente). Rota sem conta ou GPS por visita: não existem aqui.
   */
  function abordarEstabelecimento(usuario, entrada = {}) {
    const rota = registros.obterNoEscopo(usuario, 'crm_rotas', String(entrada.rota_id ?? ''));
    if (!['PROSPECCAO', 'MISTA'].includes(String(rota.modalidade ?? 'VISITA_CLIENTES'))) throw new ErroHttp(409, 'Abordagem só em rotas de prospeção.');
    if (rota.status_execucao !== 'INICIADA') throw new ErroHttp(409, 'Inicie a rota antes de abordar estabelecimentos.');
    const nome = String(entrada.nome ?? '').trim();
    if (nome.length < 2) throw new ErroHttp(422, 'Indique o nome do estabelecimento (mínimo 2 caracteres).');
    // Levantamento opcional (T57j): valida tudo antes de criar o que quer que seja, para a abordagem não ficar a meio.
    const lev = entrada.levantamento ?? null;
    if (lev) {
      registros.exigir(usuario, 'criar', 'crm_levantamentos_cliente');
      if (lev.origens_json) {
        let j = null;
        try { j = JSON.parse(String(lev.origens_json)); } catch { throw new ErroHttp(422, 'As origens de compra não são JSON válido.'); }
        if (j === null || typeof j !== 'object') throw new ErroHttp(422, 'As origens de compra têm de ser um objeto ou uma lista JSON.');
      }
    }
    const levantamentoDe = (cli) => {
      const rid = `${entrada.request_id}:lev`;
      const ja = store.todos('crm_levantamentos_cliente').find((l) => l.empresa_id === rota.empresa_id && l.request_id === rid);
      if (ja) return registros.publico('crm_levantamentos_cliente', ja);
      if (!lev) return null;
      return registros.criar(usuario, 'crm_levantamentos_cliente', { ...lev, cliente_id: cli.id, empresa_id: rota.empresa_id, request_id: rid });
    };
    const visivel = (c) => { try { registros.obterNoEscopo(usuario, 'crm_clientes', c.id); return true; } catch { return false; } };
    const paragemDe = (cli) => store.todos('crm_tarefas_prospeccao').find((t) => !t.arquivado && t.rota_id === rota.id && t.cliente_id === cli.id);
    let cliente; let origem = 'NOVO_CADASTRO';
    if (entrada.reusar_cliente_id) {
      cliente = registros.obterNoEscopo(usuario, 'crm_clientes', String(entrada.reusar_cliente_id));
      if (cliente.empresa_id !== rota.empresa_id) throw new ErroHttp(403, 'Cliente de outra empresa.');
      if (cliente.arquivado) throw new ErroHttp(409, `O cliente "${cliente.nome}" está arquivado: restaure-o no CRM.`);
      origem = 'CLIENTE_EXISTENTE';
    } else {
      const { rota_id: _r, forcar_novo: forcar, reusar_cliente_id: _u, resultado: _res, proxima_acao: _pa, objetivo: _o, levantamento: _l, ...dados } = entrada;
      const existentes = store.todos('crm_clientes').filter((c) => c.empresa_id === rota.empresa_id && visivel(c));
      const dec = decidirImportacao(existentes, { ...dados, nome });
      if (dec.acao === 'atualizar') {
        const ja = paragemDe(dec.existente);
        if (ja) return { tarefa: registros.publico('crm_tarefas_prospeccao', ja), cliente: registros.publico('crm_clientes', dec.existente), levantamento: levantamentoDe(dec.existente), abordagem_origem: 'CLIENTE_EXISTENTE', idempotente: true };
        if (!forcar) throw new ErroHttp(409, `Possível duplicação: ${dec.existente.nome}. Reutilize o cadastro existente ou confirme novo cadastro.`);
      }
      cliente = registros.criar(usuario, 'crm_clientes', { ...dados, nome, empresa_id: rota.empresa_id, tipo: 'SALAO_BELEZA', status: 'PROSPECT' }, { requestId: entrada.request_id });
    }
    const ja = paragemDe(cliente);
    if (ja) return { tarefa: registros.publico('crm_tarefas_prospeccao', ja), cliente: registros.publico('crm_clientes', cliente), levantamento: levantamentoDe(cliente), abordagem_origem: origem, idempotente: true };
    const tarefa = registros.criar(usuario, 'crm_tarefas_prospeccao', {
      cliente_id: cliente.id, rota_id: rota.id, empresa_id: rota.empresa_id, status: 'CONCLUIDA',
      objetivo: entrada.objetivo, resultado: entrada.resultado, proxima_acao: entrada.proxima_acao,
    }, { requestId: entrada.request_id });
    return { tarefa, cliente: registros.publico('crm_clientes', cliente), levantamento: levantamentoDe(cliente), abordagem_origem: origem, idempotente: false };
  }

  /**
   * Iniciar rota com localização opcional (T57i, réplica de rotaOlive `iniciar`): mesma regra da ação `iniciar` (concluída 409,
   * já iniciada devolve a rota sem mexer) e, se vier posição, guarda latitude, longitude e precisão; latitude e longitude vêm juntas.
   */
  function iniciarRota(usuario, entrada = {}) {
    registros.exigir(usuario, 'editar', 'crm_rotas');
    const rota = registros.obterNoEscopo(usuario, 'crm_rotas', String(entrada.rota_id ?? ''));
    const temLat = entrada.latitude !== undefined && entrada.latitude !== null;
    const temLng = entrada.longitude !== undefined && entrada.longitude !== null;
    if (temLat !== temLng) throw new ErroHttp(422, 'Indique latitude e longitude juntas.');
    if (rota.status_execucao === 'CONCLUIDA') throw new ErroHttp(409, 'Rota já concluída.');
    if (rota.status_execucao === 'INICIADA') return { rota: registros.publico('crm_rotas', rota), idempotente: true };
    const definir = { status_execucao: 'INICIADA', iniciada_em: new Date().toISOString() };
    if (temLat) Object.assign(definir, { iniciada_lat: entrada.latitude, iniciada_lng: entrada.longitude, iniciada_precisao: entrada.precisao ?? null });
    const nova = registros.atualizar(usuario, 'crm_rotas', String(rota.id), {}, { porServico: true, definir });
    return { rota: nova, idempotente: false };
  }

  /** Abordagens de uma rota (paragens de prospeção concluídas), mais recentes primeiro; só de quem vê a rota. */
  function abordagensDaRota(usuario, rotaId) {
    const rota = registros.obterNoEscopo(usuario, 'crm_rotas', String(rotaId ?? ''));
    return store.todos('crm_tarefas_prospeccao')
      .filter((t) => !t.arquivado && t.rota_id === rota.id && t.status === 'CONCLUIDA')
      .sort((a, b) => String(b.criado_em ?? '').localeCompare(String(a.criado_em ?? '')))
      .map((t) => registros.publico('crm_tarefas_prospeccao', t));
  }

  /**
   * Auditoria de edição (T58r; réplica de oliveAuditoriaEdicao): chamada depois de gravar a edição de um influencer, campanha,
   * publicação ou despesa. Guarda o snapshot antes/depois numa operação de controlo e publica o registo de auditoria; sem
   * comprovativo de gravação a operação fica em revisão manual (nunca se fabrica auditoria). Sem campos alterados não faz nada.
   * Um snapshot acima do limite recusa a edição (400), como no Base44.
   */
  function auditarEdicao(usuario, { entidade, atual, registro, mode, motivo, requestId }) {
    const campos = {};
    for (const k of Object.keys(registro)) {
      if (CAMPOS_SISTEMA.has(k)) continue;
      if (JSON.stringify(registro[k] ?? null) !== JSON.stringify(atual[k] ?? null)) campos[k] = registro[k] ?? null;
    }
    if (!Object.keys(campos).length) return null;
    let prep;
    try { prep = prepararAuditoria(entidade, atual, { request_id: requestId ?? undefined, versao_edicao: Number(atual.versao ?? 0), mode, motivo }, campos, novoId); }
    catch (e) { if (e instanceof ErroAuditoria) throw new ErroHttp(e.status, e.message); throw e; }
    const empresaId = registro.empresa_id ?? atual.empresa_id ?? null;
    const base = { empresa_id: empresaId };
    const teste = registro.is_teste === true;
    const op = registros.criar(usuario, 'crm_operacoes_controlo', base, { porServico: true, definir: { entidade, entidade_id: String(atual.id), payload_json: prep.json, is_teste: teste } });
    const logs = store.todos('crm_log_auditoria').filter((l) => l.operacao_id === op.id);
    const decisao = decidirPublicacao({ id: String(op.id), payload_json: prep.json, auditoria_claim_token: null }, logs, [String(op.id)]); // gravada agora: o comprovativo é a própria operação
    if (decisao.estado === 'manual') {
      registros.atualizar(usuario, 'crm_operacoes_controlo', String(op.id), {}, { porServico: true, definir: { estado: 'MANUAL', motivo_manual: decisao.motivo.slice(0, 300) } });
      return { operacao_id: op.id, estado: 'MANUAL' };
    }
    if (decisao.estado === 'confirmada') {
      registros.atualizar(usuario, 'crm_operacoes_controlo', String(op.id), {}, { porServico: true, definir: { estado: 'CONFIRMADA', auditoria_id: decisao.auditoria_id } });
      return { operacao_id: op.id, estado: 'CONFIRMADA', auditoria_id: decisao.auditoria_id };
    }
    const { tipo, resumo } = resumoAuditoria(decisao.info, String(op.id), false);
    const log = registros.criar(usuario, 'crm_log_auditoria', base, { porServico: true, definir: {
      entidade, entidade_id: String(atual.id), tipo, resumo, operacao_id: String(op.id), utilizador_id: usuario.id, utilizador_nome: usuario.nome ?? null,
      data_hora: new Date().toISOString(), is_teste: teste,
    } });
    registros.atualizar(usuario, 'crm_operacoes_controlo', String(op.id), {}, { porServico: true, definir: { estado: 'CONFIRMADA', auditoria_id: String(log.id) } });
    return { operacao_id: op.id, estado: 'CONFIRMADA', auditoria_id: log.id };
  }

  return { nome: 'crm', servicos: { auditarEdicao, obterOuCriarCliente, registrarInteracao, portalConta, portalVendas, portalPedidos, portalEntregas, portalLojas, portalMarketing, importarSalao, abordarEstabelecimento, abordagensDaRota, iniciarRota } };
}
