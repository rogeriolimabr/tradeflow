// Parte de servidor do CRM: o que os outros módulos (QUERO, KubuKa) usam para nunca duplicar
// clientes e para escrever no histórico do cliente.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { procurarCliente } from '../regras.js';
import { acessoPortal, moduloPermitido, contaVisivelPortal } from '../portal-cliente.ts';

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
    const conta = pedido.conta_id || usuario.conta_contratante_id
      ? store.obter('contas_contratantes', String(pedido.preview ? pedido.conta_id : usuario.conta_contratante_id ?? '')) ?? null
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

  return { nome: 'crm', servicos: { obterOuCriarCliente, registrarInteracao, portalConta, portalVendas } };
}
