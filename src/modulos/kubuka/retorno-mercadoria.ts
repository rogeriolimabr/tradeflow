import { z } from 'zod';

/**
 * Retorno de mercadoria recusada à porta (réplica de entregaOlive: receber, inspecionar, libertar, atribuir transporte;
 * regras de base44/shared/oliveRececao.ts). Só regras puras, sem escrita. Chegada física e disponibilizar para venda são
 * actos distintos: só o conforme entra no stock; o resto fica retido até inspeção conforme, libertada por pessoa diferente.
 */

export const CONDICOES_RECECAO = ['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA'] as const;
export const CONDICOES_INSPECAO = ['CONFORME', 'DANIFICADA', 'NAO_CONFERIDA', 'MISTA'] as const;
const PERFIS_INSPECAO = ['ARMAZEM', 'SUPERVISOR', 'GESTOR', 'ADMIN'];
const PERFIS_LIBERACAO = ['GESTOR', 'SUPERVISOR', 'ADMIN'];
const PERFIS_ATRIBUICAO = ['ADMIN', 'GESTOR'];

const r2 = (n: number): number => Math.round(n * 100) / 100;

export const obrigacaoSchema = z.object({
  status: z.string().default('PENDENTE'),
  quantidade: z.number().default(0),
  quantidade_recebida: z.number().default(0),
  quantidade_retida_un: z.number().default(0),
  quantidade_disponibilizada_un: z.number().default(0),
  quantidade_liberada_un: z.number().default(0),
  quantidade_conforme_inspecionada: z.number().default(0),
  condicao: z.string().nullish(),
  condicao_inspecionada: z.string().nullish(),
  inspecionada_em: z.string().nullish(),
  inspetor_user_id: z.string().nullish(),
  responsavel_user_id: z.string().nullish(),
  ambiente: z.string().default('real'),
});
export type Obrigacao = z.input<typeof obrigacaoSchema>;
export type Resultado<T> = { ok: true; valor: T } | { ok: false; codigo: number; erro: string };
const falha = (codigo: number, erro: string): { ok: false; codigo: number; erro: string } => ({ ok: false, codigo, erro });

/** Quanto falta receber (nunca negativo). */
export function emFaltaReceber(declarado: number, recebido: number): number {
  return r2(Math.max(0, declarado - recebido));
}

/** Chegada com condição: conforme é disponibilizada; o resto fica retido. Condição em falta = erro. */
export function repartirPorCondicao(condicao: string, quantidade: number): { erro: string; disponibilizada: number; retida: number } {
  const c = String(condicao || '').toUpperCase();
  if (!(CONDICOES_RECECAO as readonly string[]).includes(c)) {
    return { erro: 'declare a condição da mercadoria recebida (conforme, danificada ou não conferida)', disponibilizada: 0, retida: 0 };
  }
  return { erro: '', disponibilizada: c === 'CONFORME' ? quantidade : 0, retida: c === 'CONFORME' ? 0 : quantidade };
}

export type RececaoPlano = {
  quantidade_recebida: number;
  quantidade_disponibilizada_un: number;
  quantidade_retida_un: number;
  condicao: string;
  status: 'RECEBIDA' | 'RECEBIDA_PARCIAL';
  /** Movimento de stock (DEVOLUCAO) só quando conforme; retida não cria movimento. */
  movimento_stock: number;
  alerta_quarentena: boolean;
  responsabilidade_status: 'ATRIBUIDA' | 'POR_ATRIBUIR';
};

/**
 * Receção física no armazém. Anulada não se recebe; não há dupla receção (só o que falta receber); quantidade > 0;
 * condição obrigatória. Sem efeito financeiro (nunca foi venda). Responsável pelo transporte opcional (mantém pendência se faltar).
 */
export function planearRececao(bruta: Obrigacao, quantidade: number, condicao: string, responsavelTransporte?: string): Resultado<RececaoPlano> {
  const o = obrigacaoSchema.parse(bruta);
  const cond = String(condicao || '').toUpperCase();
  if (o.status === 'ANULADA') return falha(409, 'não há mercadoria recusada a receber nesta entrega');
  const parte = repartirPorCondicao(cond, quantidade);
  if (parte.erro) return falha(409, parte.erro);
  if (!(quantidade > 0)) return falha(409, 'quantidade inválida');
  const emFalta = emFaltaReceber(o.quantidade, o.quantidade_recebida);
  if (quantidade - emFalta > 0.0001) {
    return falha(409, emFalta <= 0 ? 'esta mercadoria já foi recebida (não há dupla receção)' : 'só pode receber o que ainda está pendente de devolução');
  }
  const recebida = r2(o.quantidade_recebida + quantidade);
  const conforme = parte.disponibilizada > 0;
  const condFinal = conforme ? (o.quantidade_retida_un > 0 ? 'MISTA' : 'CONFORME') : (o.quantidade_disponibilizada_un > 0 ? 'MISTA' : cond);
  return {
    ok: true,
    valor: {
      quantidade_recebida: recebida,
      quantidade_disponibilizada_un: r2(o.quantidade_disponibilizada_un + parte.disponibilizada),
      quantidade_retida_un: r2(o.quantidade_retida_un + parte.retida),
      condicao: condFinal,
      status: recebida >= o.quantidade ? 'RECEBIDA' : 'RECEBIDA_PARCIAL',
      movimento_stock: parte.disponibilizada,
      alerta_quarentena: parte.retida > 0,
      responsabilidade_status: responsavelTransporte || o.responsavel_user_id ? 'ATRIBUIDA' : 'POR_ATRIBUIR',
    },
  };
}

/** Atribuir responsável pelo transporte: só ADMIN/GESTOR, motivo ≥ 5 caracteres, responsável ativo. */
export function validarAtribuicaoTransporte(funcao: string, motivo: string, responsavelAtivo: boolean): Resultado<true> {
  if (!PERFIS_ATRIBUICAO.includes(funcao)) return falha(403, 'Sem permissão para atribuir responsabilidade');
  if (motivo.trim().length < 5) return falha(400, 'Motivo obrigatório para atribuir a responsabilidade (mínimo 5 caracteres)');
  if (!responsavelAtivo) return falha(400, 'Nada foi alterado: o responsável indicado não está identificado e ativo na equipa.');
  return { ok: true, valor: true };
}

export type InspecaoPlano = { condicao_inspecionada: string; quantidade_conforme_inspecionada: number; retida: number };

/** Inspeção da mercadoria retida: perfil armazém/supervisão/gestão; condição válida; só com retida > 0; conforme limitado à retida. */
export function planearInspecao(bruta: Obrigacao, funcao: string, condicao: string, quantidadeConforme: number): Resultado<InspecaoPlano> {
  const o = obrigacaoSchema.parse(bruta);
  if (!PERFIS_INSPECAO.includes(funcao)) return falha(403, 'Inspeção exige perfil de armazém, supervisão ou gestão');
  const cond = String(condicao || '').toUpperCase();
  if (!(CONDICOES_INSPECAO as readonly string[]).includes(cond)) return falha(400, 'Condição inválida (CONFORME, DANIFICADA, NAO_CONFERIDA ou MISTA)');
  if (o.status === 'ANULADA') return falha(409, 'Obrigação anulada');
  if (o.quantidade_retida_un <= 0) return falha(409, 'Sem mercadoria retida para inspecionar nesta obrigação');
  const qc = Math.min(Math.max(0, quantidadeConforme || 0), o.quantidade_retida_un);
  return { ok: true, valor: { condicao_inspecionada: cond, quantidade_conforme_inspecionada: qc, retida: o.quantidade_retida_un } };
}

/** Quanto se pode libertar e quem pode autorizar. Regra B: quem inspecionou não liberta (nem o administrador). */
export function podeLibertarQuarentena(bruta: Obrigacao, autorizanteUserId: string): { liberavel: number; erros: string[] } {
  const o = obrigacaoSchema.parse(bruta);
  const liberavel = r2(Math.max(0, Math.min(o.quantidade_conforme_inspecionada - o.quantidade_liberada_un, o.quantidade_retida_un)));
  if (!o.inspecionada_em || !o.condicao_inspecionada) return { liberavel, erros: ['Libertação exige inspeção prévia registada'] };
  if (!['CONFORME', 'MISTA'].includes(o.condicao_inspecionada)) return { liberavel, erros: ['Inspeção não confirmou mercadoria conforme para libertar'] };
  if (o.inspetor_user_id && o.inspetor_user_id === autorizanteUserId) {
    return { liberavel, erros: ['Separação de funções: quem inspecionou não pode autorizar a libertação. Indique outro utilizador autorizado (GESTOR, SUPERVISOR ou ADMIN). Nada foi alterado.'] };
  }
  if (liberavel <= 0) return { liberavel, erros: ['Sem mercadoria conforme inspecionada por libertar (já libertada ou inspeção não confirmou conforme)'] };
  return { liberavel, erros: [] };
}

export type LiberacaoPlano = { liberada: number; quantidade_retida_un: number; quantidade_disponibilizada_un: number; quantidade_liberada_un: number; condicao: string };

/**
 * Libertação de quarentena: perfil GESTOR/SUPERVISOR/ADMIN, quantidades indicadas > 0 e dentro do conforme inspecionado por libertar.
 * Bloqueada em dados reais (a reposição de stock ainda não está comprovada no Base44: 423). A libertação é a primeira e única
 * entrada dessas unidades no livro de stock.
 */
export function planearLiberacao(bruta: Obrigacao, funcao: string, autorizanteUserId: string, quantidades: number[]): Resultado<LiberacaoPlano> {
  const o = obrigacaoSchema.parse(bruta);
  if (!PERFIS_LIBERACAO.includes(funcao)) return falha(403, 'Libertação exige perfil autorizante (GESTOR, SUPERVISOR ou ADMIN)');
  if (!quantidades.length) return falha(400, 'Indique as quantidades a libertar');
  if (o.status === 'ANULADA') return falha(409, 'Obrigação anulada');
  if (o.ambiente !== 'teste') return falha(423, 'Libertação de quarentena bloqueada em dados reais: a reposição de stock ainda não está comprovada. Nada foi alterado.');
  const q0 = podeLibertarQuarentena(o, autorizanteUserId);
  if (q0.erros[0]) return falha(409, q0.erros[0]);
  for (const q of quantidades) {
    if (!(q > 0)) return falha(409, 'quantidade inválida');
    if (q > q0.liberavel) return falha(409, 'quantidade superior à conforme inspecionada por libertar');
  }
  const total = r2(quantidades.reduce((a, q) => a + q, 0));
  if (total > q0.liberavel + 0.0001) return falha(409, 'quantidade superior à conforme inspecionada por libertar');
  const retida = r2(o.quantidade_retida_un - total);
  const disp = r2(o.quantidade_disponibilizada_un + total);
  return {
    ok: true,
    valor: {
      liberada: total,
      quantidade_retida_un: retida,
      quantidade_disponibilizada_un: disp,
      quantidade_liberada_un: r2(o.quantidade_liberada_un + total),
      condicao: retida > 0 ? (disp > 0 ? 'MISTA' : o.condicao_inspecionada ?? 'MISTA') : 'CONFORME',
    },
  };
}
