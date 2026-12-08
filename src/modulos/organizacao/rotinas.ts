import { z } from 'zod';

/**
 * Rotinas de negócio da Organização (réplica das rotinas agendadas do Base44), só regras puras:
 * recebem os dados e o "hoje", devolvem o que fazer. Sem agendador e sem escrita (decisão do dono).
 * Datas em AAAA-MM-DD; "hoje" é o dia de Luanda (UTC+1), passado de fora para ser testável.
 */

const DIA = z.string().regex(/^\d{4}-\d{2}-\d{2}/).transform((s) => s.slice(0, 10));
const MS_DIA = 86400000;

/** Dias de calendário de `hoje` até `fim` (negativo se já passou). Equivale ao ceil do Base44 sobre datas sem hora. */
export function diasRestantes(fim: string, hoje: string): number {
  return Math.round((Date.parse(`${DIA.parse(fim)}T00:00:00Z`) - Date.parse(`${DIA.parse(hoje)}T00:00:00Z`)) / MS_DIA);
}

/** Dia de Luanda (UTC+1, sem hora de verão) de um instante. */
export const hojeEmLuanda = (agora: Date): string => new Date(agora.getTime() + 3600000).toISOString().slice(0, 10);

// ---- Contratos pré-pagos: expiração (verificarContratosPrePagosExpirando, 08:00) ----
export const AVISO_PREPAGO_DIAS = 3;

const prePagoSchema = z.object({
  id: z.string(),
  status: z.string(),
  data_fim: DIA.nullish(),
  dias_restantes: z.number().nullish(),
  cliente_telefone: z.string().nullish(),
});
export type PrePago = z.input<typeof prePagoSchema>;
export type AcaoPrePago =
  | { id: string; acao: 'expirar'; avisar: false; novo: { status: 'expirado'; dias_restantes: 0 } }
  | { id: string; acao: 'atualizar'; avisar: boolean; novo: { dias_restantes: number } };

/**
 * Só contratos ativos com data de fim. Fim hoje ou passado: expira (dias 0). Faltam exatamente 3 dias: conta como aviso.
 * Senão, atualiza os dias restantes só se mudaram. Contratos sem nada a fazer não aparecem.
 */
export function rotinaPrePagosExpiracao(contratos: PrePago[], hoje: string): AcaoPrePago[] {
  const saida: AcaoPrePago[] = [];
  for (const bruto of contratos) {
    const c = prePagoSchema.parse(bruto);
    if (c.status !== 'ativo' || !c.data_fim) continue;
    const dias = diasRestantes(c.data_fim, hoje);
    if (dias <= 0) { saida.push({ id: c.id, acao: 'expirar', avisar: false, novo: { status: 'expirado', dias_restantes: 0 } }); continue; }
    const avisar = dias === AVISO_PREPAGO_DIAS;
    if (avisar || dias !== c.dias_restantes) saida.push({ id: c.id, acao: 'atualizar', avisar, novo: { dias_restantes: dias } });
  }
  return saida;
}

// ---- Alerta de fim de contrato (alertaFimContrato, 09:00) ----
export const ALERTA_FIM_CONTRATO_DIAS = 30;

const contratoSchema = z.object({
  id: z.string(),
  status: z.string(),
  data_fim: DIA.nullish(),
  numero: z.string().nullish(),
  cliente_nome: z.string().nullish(),
  valor_mensal: z.number().nullish(),
  gratis_dias: z.number().nullish(),
});
export type ContratoParaAlerta = z.input<typeof contratoSchema>;
export type AlertaFimContrato = { contrato_id: string; cliente: string; numero: string; data_fim: string; dias_restantes: number; valor_mensal: number; gratis_dias: number };

/** Contratos ATIVOS com fim entre hoje (0) e 30 dias, inclusive; quem recebe é o admin (e-mail fica de fora). */
export function rotinaAlertaFimContrato(contratos: ContratoParaAlerta[], hoje: string): AlertaFimContrato[] {
  const saida: AlertaFimContrato[] = [];
  for (const bruto of contratos) {
    const c = contratoSchema.parse(bruto);
    if (c.status !== 'ATIVO' || !c.data_fim) continue;
    const dias = diasRestantes(c.data_fim, hoje);
    if (dias < 0 || dias > ALERTA_FIM_CONTRATO_DIAS) continue;
    saida.push({ contrato_id: c.id, cliente: c.cliente_nome ?? '', numero: c.numero ?? '', data_fim: c.data_fim, dias_restantes: dias, valor_mensal: c.valor_mensal ?? 0, gratis_dias: c.gratis_dias ?? 0 });
  }
  return saida;
}

// ---- Cobrança diária de pendências (cobrancaDiariaPendencias, 09:00, 12:00 e 16:00) ----
export const FUNCOES_COBRADAS = ['promotor', 'repositor', 'supervisor', 'coordenador'] as const;
export const ESTADOS_NAO_COBRADOS = ['bloqueado', 'inativo', 'suspenso'] as const;
export const ESTADOS_OCORRENCIA_ABERTA = ['ABERTA', 'ATRIBUIDA', 'EM_TRATAMENTO', 'AGUARDANDO_ATRIBUICAO'] as const;
export const MAX_OCORRENCIAS_COBRADAS = 5;
export const SCORE_MEDIO_MINIMO = 50;
export const VISITAS_MINIMAS = 2;

export type TipoPendencia = 'CHECKOUT_PENDENTE' | 'OCORRENCIA_ABERTA' | 'PESQUISA_CAMPO_PENDENTE' | 'PONTO_EXTRA_FALTANTE' | 'HORARIO_TRABALHO' | 'BAIXA_EXECUCAO';
export type Pendencia = { tipo: TipoPendencia; descricao: string; loja: string; item_id: string };

const colaboradorSchema = z.object({ id: z.string(), funcao: z.string(), estado: z.string().nullish() });
const checkSchema = z.object({ id: z.string(), colaborador_id: z.string(), loja: z.string().nullish(), hora_chegada: z.string().nullish(), hora_saida: z.string().nullish(), score_visita: z.number().nullish() });
const ocorrenciaSchema = z.object({ id: z.string(), responsavel_id: z.string(), estado: z.string(), titulo: z.string().nullish(), tipo: z.string().nullish(), loja_nome: z.string().nullish() });
const dadosCobrancaSchema = z.object({
  checks: z.array(checkSchema),
  ocorrencias: z.array(ocorrenciaSchema),
  /** Colaboradores com pesquisa de campo respondida hoje. */
  pesquisas: z.array(z.string()),
  /** Colaboradores com foto de ponto extra hoje. */
  fotosExtra: z.array(z.string()),
  /** Colaboradores com presença registada hoje. */
  presencas: z.array(z.string()),
});
export type DadosCobranca = z.input<typeof dadosCobrancaSchema>;
export type ColaboradorCobravel = z.input<typeof colaboradorSchema>;

/** Só funções operacionais e quem não está bloqueado, inativo ou suspenso (sem estado conta como ativo). */
export function eCobravel(c: ColaboradorCobravel): boolean {
  const k = colaboradorSchema.parse(c);
  return (FUNCOES_COBRADAS as readonly string[]).includes(k.funcao.toLowerCase()) && !(ESTADOS_NAO_COBRADOS as readonly string[]).includes((k.estado ?? '').toLowerCase());
}

/** Pendências de um colaborador no dia, pela ordem do Base44. Vazio = não se cobra. */
export function pendenciasDoColaborador(colaboradorId: string, dados: DadosCobranca): Pendencia[] {
  const d = dadosCobrancaSchema.parse(dados);
  const out: Pendencia[] = [];
  const meus = d.checks.filter((c) => c.colaborador_id === colaboradorId);
  for (const c of meus) if (c.hora_chegada && !c.hora_saida) out.push({ tipo: 'CHECKOUT_PENDENTE', descricao: `Check-out pendente em ${c.loja || 'loja'}`, loja: c.loja ?? '', item_id: c.id });
  d.ocorrencias
    .filter((o) => o.responsavel_id === colaboradorId && (ESTADOS_OCORRENCIA_ABERTA as readonly string[]).includes(o.estado))
    .slice(0, MAX_OCORRENCIAS_COBRADAS)
    .forEach((o) => out.push({ tipo: 'OCORRENCIA_ABERTA', descricao: `Ocorrência: ${o.titulo || o.tipo || 'Sem título'}`, loja: o.loja_nome ?? '', item_id: o.id }));
  if (!d.pesquisas.includes(colaboradorId)) out.push({ tipo: 'PESQUISA_CAMPO_PENDENTE', descricao: 'Pesquisa de campo semanal ainda não respondida', loja: '', item_id: '' });
  if (!d.fotosExtra.includes(colaboradorId)) out.push({ tipo: 'PONTO_EXTRA_FALTANTE', descricao: 'Nenhuma foto de ponto extra registada hoje — ganha mais pontos!', loja: '', item_id: '' });
  if (!d.presencas.includes(colaboradorId) && meus.length === 0) out.push({ tipo: 'HORARIO_TRABALHO', descricao: 'Sem registo de presença ou check-in hoje', loja: '', item_id: '' });
  if (meus.length > 0 && meus.length < VISITAS_MINIMAS) out.push({ tipo: 'BAIXA_EXECUCAO', descricao: `Apenas ${meus.length} visita(s) hoje — execução baixa`, loja: '', item_id: '' });
  if (meus.length > 0) {
    const media = meus.reduce((t, c) => t + (c.score_visita ?? 0), 0) / meus.length;
    if (media < SCORE_MEDIO_MINIMO) out.push({ tipo: 'BAIXA_EXECUCAO', descricao: `Score médio das visitas: ${Math.round(media)}/100 — abaixo do esperado`, loja: '', item_id: '' });
  }
  return out;
}

/** Mensagem da cobrança: primeiro nome, lista numerada. */
export function resumoCobranca(nome: string, pendencias: Pendencia[]): string {
  const primeiro = nome.trim().split(/\s+/)[0] || 'Olá';
  return `Olá ${primeiro}! Tenho ${pendencias.length} pendência(s) para ti hoje:\n${pendencias.map((p, i) => `${i + 1}. ${p.descricao}`).join('\n')}\n\nResolve cada uma anexando um print ou foto.`;
}

/**
 * Quem é cobrado hoje. Aperto face ao Base44 (que criava outra cobrança em cada uma das 3 execuções diárias):
 * quem já tem cobrança do dia fica de fora (o recurso cobrancas_pendencias só admite uma por colaborador e dia).
 */
export function rotinaCobrancaDiaria(colaboradores: Array<ColaboradorCobravel & { nome?: string }>, dados: DadosCobranca, jaCobrados: string[] = []) {
  const saida: Array<{ colaborador_id: string; pendencias: Pendencia[]; total_pendencias: number; resumo: string }> = [];
  for (const c of colaboradores) {
    if (!eCobravel(c) || jaCobrados.includes(c.id)) continue;
    const pendencias = pendenciasDoColaborador(c.id, dados);
    if (pendencias.length === 0) continue;
    saida.push({ colaborador_id: c.id, pendencias, total_pendencias: pendencias.length, resumo: resumoCobranca(c.nome ?? '', pendencias) });
  }
  return saida;
}
