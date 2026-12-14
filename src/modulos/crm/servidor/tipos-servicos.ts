// Tipo do serviço crm.portalConta para as rotas (o servidor do CRM é JavaScript).
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { PedidoPortal } from '../portal-cliente.ts';

export type ServicosCrmPortal = {
  portalConta(usuario: Usuario, pedido?: PedidoPortal & { modulo?: string }): { conta: Record<string, string | boolean | string[] | null | undefined> | null; modulos: string[]; preview: boolean };
  portalVendas(usuario: Usuario, pedido?: PedidoPortal): { conta_id: string; valores_ocultos: boolean; vendas: Array<Record<string, string | number | null | undefined>> };
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    crm: ServicosCrmPortal;
  }
}
