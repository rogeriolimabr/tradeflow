// T55c — regras puras da anulação manual de pedido/fatura (réplica de anularOlive do Base44). Valores em Kz inteiros.
// Só prevê o cenário e as travas; os efeitos (cancelar entrega/pedido/venda, pendência de reembolso) são dos fluxos próprios.
import { z } from 'zod';

export const CENARIOS_ANULACAO = ['sem_expedicao', 'venda_sem_pagamento', 'venda_com_pagamento', 'faturado_sem_venda'] as const;
export type CenarioAnulacao = (typeof CENARIOS_ANULACAO)[number];
/** Só a gestão e a administração anulam (a coordenação nem vê a ação). */
export const PERFIS_ANULACAO = ['admin', 'gestor'] as const;
/** Entregas em trânsito: bloqueiam a anulação até serem resolvidas como recusadas. */
export const ENTREGA_EM_TRANSITO = ['EM_ROTA', 'PARCIAL'] as const;
/** Entregas já fechadas com mercadoria entregue: o pedido conta como faturado. */
export const ENTREGA_FECHADA_VALIDA = ['ENTREGUE', 'ENCERRADA'] as const;

const KZ_MAX = 100000000000;
const kz = z.number().int().min(0).max(KZ_MAX);

const entradaSchema = z.object({
  perfil: z.string(),
  pedido: z.object({ status: z.string(), ambiente_teste: z.boolean().default(false), conta_contratante_id: z.string().optional() }),
  perfilTeste: z.boolean().default(false),
  contaPerfil: z.string().optional(),
  entregas: z.array(z.object({ status: z.string(), devolucao_pendente: z.boolean().optional() })).default([]),
  vendas: z.array(z.object({ status: z.string(), valor_liquido: kz.optional() })).default([]),
  pagamentos: z.array(z.object({ status: z.string(), valor: kz })).default([]),
  /** Conta com libertação operacional do ciclo aprovado (ou ambiente de teste): permite concluir a entrega como recusada. */
  recusadaDisponivel: z.boolean().default(false),
});
export type EntradaAnulacao = z.input<typeof entradaSchema>;

export class ErroAnulacao extends Error {
  readonly status: number;
  constructor(mensagem: string, status: number) { super(mensagem); this.status = status; }
}

export interface PrevisaoAnulacao {
  cenario: CenarioAnulacao | null;
  bloqueios: string[];
  pendencias: { tipo: 'reembolso'; descricao: string; valor: number }[];
  recebidoValidado: number;
}

/** Quem pode anular e se o pedido está no âmbito de quem pede (conta contratante e ambiente teste/real). */
export function podeAnular(perfil: string, pedido: { ambiente_teste?: boolean; conta_contratante_id?: string }, ambito: { contaPerfil?: string; perfilTeste?: boolean }): void {
  if (!(PERFIS_ANULACAO as readonly string[]).includes(perfil)) throw new ErroAnulacao('Sem permissão: a anulação manual é exclusiva da gestão e administração.', 403);
  if (ambito.contaPerfil && (pedido.conta_contratante_id ?? '') !== ambito.contaPerfil) throw new ErroAnulacao('Pedido fora da conta contratante.', 403);
  if (perfil !== 'admin' && !!pedido.ambiente_teste !== !!ambito.perfilTeste) throw new ErroAnulacao('Pedido pertence a outro ambiente (teste/real).', 403);
}

/** Cenário e bloqueios da anulação (modo "prever" do Base44). Bloqueio = nada se altera até resolver. */
export function preverAnulacao(entrada: EntradaAnulacao): PrevisaoAnulacao {
  const e = entradaSchema.parse(entrada);
  podeAnular(e.perfil, e.pedido, { contaPerfil: e.contaPerfil, perfilTeste: e.perfilTeste });
  const confirmada = e.vendas.some((v) => v.status === 'CONFIRMADA');
  const emTransito = e.entregas.some((x) => (ENTREGA_EM_TRANSITO as readonly string[]).includes(x.status));
  const devolucaoPendente = e.entregas.some((x) => x.devolucao_pendente === true);
  const porEstornar = e.pagamentos.filter((p) => p.status !== 'ESTORNADO');
  const recebidoValidado = porEstornar.filter((p) => p.status === 'VALIDADO').reduce((s, p) => s + p.valor, 0);
  const faturadoSemVenda = !confirmada && (e.pedido.status === 'FATURADO' || e.entregas.some((x) => (ENTREGA_FECHADA_VALIDA as readonly string[]).includes(x.status)));
  const recusadaDisponivel = e.pedido.ambiente_teste || e.recusadaDisponivel;

  const bloqueios: string[] = [];
  if (emTransito) bloqueios.push(recusadaDisponivel
    ? 'Conclua a entrega em trânsito como RECUSADA na porta primeiro (cria obrigação de retorno). O stock só regressa após receção no armazém.'
    : 'A entrega está em trânsito mas a conclusão como RECUSADA não está disponível: a conta não tem libertação operacional para o ciclo aprovado. A anulação não pode prosseguir até a entrega ser resolvida.');
  if (devolucaoPendente) bloqueios.push('Existe devolução pendente de receção pelo armazém. Registe a receção antes de anular.');

  let cenario: CenarioAnulacao | null = null;
  const pendencias: PrevisaoAnulacao['pendencias'] = [];
  if (!bloqueios.length) {
    if (confirmada) {
      if (porEstornar.length) {
        cenario = 'venda_com_pagamento';
        pendencias.push({ tipo: 'reembolso', valor: recebidoValidado, descricao: `Reembolso SOLICITADO de ${recebidoValidado} Kz (recebido validado). Recebimento original preservado. Aguarda autorização e confirmação no Financeiro, com separação de funções.` });
      } else cenario = 'venda_sem_pagamento';
    } else cenario = faturadoSemVenda ? 'faturado_sem_venda' : 'sem_expedicao';
  }
  return { cenario, bloqueios, pendencias, recebidoValidado };
}

/** Executar: motivo ≥ 5, identificador do pedido de anulação obrigatório e nenhum bloqueio (409, nada alterado). */
export function validarExecucaoAnulacao(entrada: { motivo: string; request_id: string }, previsao: PrevisaoAnulacao): { motivo: string; cenario: CenarioAnulacao } {
  const motivo = entrada.motivo.trim();
  if (motivo.length < 5) throw new ErroAnulacao('Motivo obrigatório (mínimo 5 caracteres).', 400);
  if (!entrada.request_id.trim()) throw new ErroAnulacao('request_id obrigatório.', 400);
  if (previsao.bloqueios.length) throw new ErroAnulacao(`Anulação bloqueada: ${previsao.bloqueios.join(' ')}`, 409);
  if (!previsao.cenario) throw new ErroAnulacao('Cenário de anulação não determinado.', 409);
  return { motivo, cenario: previsao.cenario };
}
