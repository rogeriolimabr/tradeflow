// Parte de servidor do CRM: o que os outros módulos (QUERO, KubuKa) usam para nunca duplicar
// clientes e para escrever no histórico do cliente.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { procurarCliente } from '../regras.js';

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

  return { nome: 'crm', servicos: { obterOuCriarCliente, registrarInteracao } };
}
