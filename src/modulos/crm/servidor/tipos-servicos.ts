// Tipo do serviço crm.portalConta para as rotas (o servidor do CRM é JavaScript).
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import type { PedidoPortal } from '../portal-cliente.ts';
import type { EntradaAbordarRota, EntradaImportarSalao, EntradaIniciarRota } from '../entradas-http.ts';
import type { EntidadeAuditada } from '../auditoria-edicao.ts';
import type { LinhaMarketing, PedidoMarketing } from '../portal-marketing.ts';

export type EdicaoAuditada = { entidade: EntidadeAuditada; atual: Registro; registro: Registro; mode?: string; motivo?: string; requestId?: string | null };

export type ServicosCrmPortal = {
  auditarEdicao(usuario: Usuario, edicao: EdicaoAuditada): { operacao_id: string; estado: 'CONFIRMADA' | 'MANUAL'; auditoria_id?: string } | null;
  portalConta(usuario: Usuario, pedido?: PedidoPortal & { modulo?: string }): { conta: Record<string, string | boolean | string[] | null | undefined> | null; modulos: string[]; preview: boolean };
  portalPedidos(usuario: Usuario, pedido?: PedidoPortal): { conta_id: string; pedidos: Array<Record<string, string | null | undefined>> };
  portalEntregas(usuario: Usuario, pedido?: PedidoPortal): { conta_id: string; entregas: Array<Record<string, string | null | undefined>> };
  portalLojas(usuario: Usuario, pedido?: PedidoPortal): { conta_id: string; lojas: Array<Record<string, string | boolean | null | undefined>> };
  portalVendas(usuario: Usuario, pedido?: PedidoPortal): { conta_id: string; valores_ocultos: boolean; vendas: Array<Record<string, string | number | null | undefined>> };
  portalMarketing(usuario: Usuario, pedido?: PedidoPortal & PedidoMarketing): { conta_id: string; sub: string; itens: LinhaMarketing[]; totais: Record<string, number>; fuso: string };
  abordarEstabelecimento(usuario: Usuario, entrada: EntradaAbordarRota): { tarefa: Record<string, string | number | boolean | null | undefined>; cliente: Record<string, string | number | boolean | null | undefined>; levantamento: Record<string, string | number | boolean | null | undefined> | null; abordagem_origem: string; idempotente: boolean };
  iniciarRota(usuario: Usuario, entrada: EntradaIniciarRota): { rota: Record<string, string | number | boolean | null | undefined>; idempotente: boolean };
  abordagensDaRota(usuario: Usuario, rotaId: string): Array<Record<string, string | number | boolean | null | undefined>>;
  importarSalao(usuario: Usuario, entrada: EntradaImportarSalao): { acao: 'criado' | 'atualizado' | 'igual'; cliente: Record<string, string | number | boolean | null | undefined> };
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    crm: ServicosCrmPortal;
  }
}
