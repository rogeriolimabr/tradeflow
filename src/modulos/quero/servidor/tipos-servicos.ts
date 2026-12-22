// Tipo dos serviços quero.* usados pelas rotas (o servidor do QUERO é JavaScript).
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { ResultadoApuramento } from '../metas-servidor.ts';
import type { CorpoAnularPedido, CorpoCancelarLote, CorpoDevolucaoCliente, CorpoReconciliar, CorpoVendaDireta } from '../entradas-http.ts';

// tipo-unknown: resposta dos serviços JS, só passa à rota e daí ao JSON
export type Resultado = Record<string, unknown> & { _repetido?: boolean };

export type ServicosQuero = {
  vendaDireta(usuario: Usuario, corpo: CorpoVendaDireta): Resultado;
  devolucaoCliente(usuario: Usuario, corpo: CorpoDevolucaoCliente): Resultado;
  recebedoresDevolucao(usuario: Usuario, consulta?: { empresa_id?: string }): { id: string; titulo: string }[];
  anularPedido(usuario: Usuario, corpo: CorpoAnularPedido): Resultado;
  cancelarVendasLote(usuario: Usuario, corpo: CorpoCancelarLote): Resultado;
  reconciliarAnulacoes(usuario: Usuario, corpo: CorpoReconciliar): Resultado;
  reconciliarReservas(usuario: Usuario, corpo: CorpoReconciliar): Resultado;
  apurarMetasMes(usuario: Usuario, consulta?: { mes?: string; vendedor_id?: string }): ResultadoApuramento;
};

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    quero: ServicosQuero;
  }
}
