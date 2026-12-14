// Regras puras do participante da troca de vouchers (réplica de ParticipanteVoucher do Base44). Não lê nem grava nada.
import { z } from 'zod';
import { calcularVouchersLista } from './mecanica-voucher.ts';
import type { ItemEmbalagem } from './mecanica-voucher.ts';
import { blocosDaLoja, numerosUsados, proximosNumerosBloco, validarListaCupoes } from './cupoes.ts';
import type { MovimentoCupao } from './cupoes.ts';

const ItemSchema = z.object({ tipo: z.string().min(1).max(30), qtd: z.number().finite() });
const ListaSchema = z.array(ItemSchema).min(1).max(20);

/** Telefone só com dígitos (aceita +, espaços e hífens); 9 a 15 dígitos, senão null. */
export function normalizarTelefone(t: string | null | undefined): string | null {
  const d = (t ?? '').replace(/[\s\-().+]/g, '');
  return /^\d{9,15}$/.test(d) ? d : null;
}

/** Lê o JSON das embalagens e calcula os vouchers pela tabela da mecânica; o servidor refaz sempre o cálculo. */
export function calcularTroca(texto: string | null | undefined):
  { erro: string } | { itens: ItemEmbalagem[]; vouchers: number; embalagens: number; detalhe: { tipo: string; qtd: number; vouchers: number }[] } {
  let bruto: unknown; // tipo-unknown: JSON vindo do formulário, validado por Zod logo a seguir
  try { bruto = JSON.parse(texto ?? ''); } catch { return { erro: 'Indique as embalagens trocadas.' }; }
  const p = ListaSchema.safeParse(bruto);
  if (!p.success) return { erro: 'Lista de embalagens inválida.' };
  const c = calcularVouchersLista(p.data);
  if ('erro' in c) return { erro: c.erro === 'EMBALAGEM_FORA_DA_MECANICA' ? 'Há uma embalagem fora da mecânica.' : 'Quantidade inválida (12g: mínimo 20 unidades).' };
  return { itens: p.data, vouchers: c.vouchers, embalagens: c.embalagens, detalhe: c.detalhe };
}

/** Estado inicial pela fatura: válida → VALIDA; em revisão → EM_REVISAO (voucher só depois de validada); anulada → recusa. */
export function estadoPelaFatura(estadoFatura: string): { estado: 'VALIDA' | 'EM_REVISAO' } | { erro: string } {
  if (estadoFatura === 'VALIDA') return { estado: 'VALIDA' };
  if (estadoFatura === 'EM_REVISAO') return { estado: 'EM_REVISAO' };
  return { erro: 'A fatura está anulada: não há troca.' };
}

/** Limites da mecânica (0 = sem limite): por participante (telefone) na ação e por dia na ação. */
export function erroLimites(o: { novos: number; jaDoParticipante: number; jaDoDia: number; limiteParticipante: number; maxPorDia: number }): string | null {
  if (o.limiteParticipante > 0 && o.jaDoParticipante + o.novos > o.limiteParticipante) return `Limite de ${o.limiteParticipante} vouchers por participante excedido.`;
  if (o.maxPorDia > 0 && o.jaDoDia + o.novos > o.maxPorDia) return `Limite de ${o.maxPorDia} vouchers por dia excedido.`;
  return null;
}

/** Confirmar (EM_REVISAO → VALIDA) e anular: só a supervisão, uma só vez; confirmar exige fatura válida; anular exige motivo ≥5. */
export function erroDecidirParticipante(o: { veEquipa: boolean; estado: string; anular: boolean; motivo: string | null | undefined; estadoFatura: string }): { status: number; erro: string } | null {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão decide trocas.' };
  if (o.anular) {
    if (o.estado === 'ANULADA') return { status: 409, erro: 'Esta troca já está anulada.' };
    if ((o.motivo ?? '').trim().length < 5) return { status: 422, erro: 'Escreva o motivo da anulação (mínimo 5 caracteres).' };
    return null;
  }
  if (o.estado !== 'EM_REVISAO') return { status: 409, erro: 'Esta troca já foi decidida.' };
  if (o.estadoFatura !== 'VALIDA') return { status: 409, erro: 'Confira primeiro a fatura.' };
  return null;
}

/** Origens da foto dos vouchers entregues (Base44): câmara do app, câmara do sistema, galeria, fila offline, sem foto. */
export const ORIGENS_CUPOM = ['CAMARA_DIRETA', 'CAMARA_SISTEMA', 'GALERIA', 'OFFLINE', 'SEM_FOTO'] as const;

/** Prova de entrega: só com foto tirada na hora (câmara direta, do sistema ou offline); parcial = câmara do sistema; galeria e sem foto não contam. */
export function provaDaFoto(origem: string | null | undefined, foto: string | null | undefined): { origem: string; prova_entrega: boolean; prova_parcial: boolean } {
  const o = (origem ?? '').trim().toUpperCase() || 'GALERIA';
  const tem = (foto ?? '').trim().length > 0;
  return { origem: o, prova_entrega: tem && (o === 'CAMARA_DIRETA' || o === 'CAMARA_SISTEMA' || o === 'OFFLINE'), prova_parcial: o === 'CAMARA_SISTEMA' };
}

/** Números dos cupões da troca: um de 5 dígitos por voucher, sem repetidos, e nenhum já usado noutra troca (não anulada) da mesma ação. */
export function erroNumerosCupoes(o: { entrada: string | null | undefined; vouchers: number; usadosNaAcao: Iterable<string> }):
  { numeros: string[] } | { erro: string; status: number } {
  const v = validarListaCupoes(o.entrada, o.vouchers);
  if ('erro' in v) return { erro: v.erro, status: 422 };
  const usados = new Set(o.usadosNaAcao);
  const repetidos = v.numeros.filter((n) => usados.has(n));
  if (repetidos.length) return { erro: `Números já usados noutra troca: ${repetidos.join(', ')}.`, status: 409 };
  return { numeros: v.numeros };
}

export interface EntradaHistoricoTroca { campo: 'voucher_numero' | 'loja_nome'; de: string; para: string; motivo: string; por: string; em: string }

/**
 * Correção da troca pela supervisão depois de lançada (editar_troca_supervisor do Base44): só a supervisão, troca não anulada,
 * motivo obrigatório, algo a mudar. Números novos: um por voucher, 5 dígitos, sem repetidos e nenhum de outra troca da ação (409);
 * loja nunca vazia. Cada campo alterado devolve uma entrada de histórico (de → para, motivo, quem, quando); nada se apaga.
 */
export function aplicarCorrecaoTroca(o: { veEquipa: boolean; estado: string; vouchers: number; motivo: string | null | undefined; numerosAtuais: string | null | undefined;
  numerosNovos: string | null | undefined; lojaAtual: string | null | undefined; lojaNova: string | null | undefined; usadosPorOutros: Iterable<string>; por: string; em: string }):
  { status: number; erro: string } | { numeros: string | null; loja: string; historico: EntradaHistoricoTroca[] } {
  if (!o.veEquipa) return { status: 403, erro: 'Só a supervisão corrige trocas.' };
  if (o.estado === 'ANULADA') return { status: 409, erro: 'Troca anulada, não pode ser corrigida.' };
  const motivo = (o.motivo ?? '').trim();
  if (!motivo) return { status: 422, erro: 'O motivo da alteração é obrigatório.' };
  const atuais = (o.numerosAtuais ?? '').trim();
  let numeros: string | null = atuais || null;
  const historico: EntradaHistoricoTroca[] = [];
  const entrada = (campo: EntradaHistoricoTroca['campo'], de: string, para: string) => historico.push({ campo, de, para, motivo: motivo.slice(0, 500), por: o.por, em: o.em });
  if ((o.numerosNovos ?? '').trim()) {
    const v = validarListaCupoes(o.numerosNovos, o.vouchers);
    if ('erro' in v) return { status: 422, erro: v.erro };
    const usados = new Set(o.usadosPorOutros);
    const repetidos = v.numeros.filter((n) => usados.has(n));
    if (repetidos.length) return { status: 409, erro: `Números já usados noutra troca: ${repetidos.join(', ')}.` };
    const novo = v.numeros.join(',');
    if (novo !== atuais) { entrada('voucher_numero', atuais, novo); numeros = novo; }
  }
  let loja = (o.lojaAtual ?? '').trim();
  if ((o.lojaNova ?? '').trim()) {
    const nova = (o.lojaNova ?? '').trim();
    if (nova.length > 200) return { status: 422, erro: 'Nome da loja demasiado longo.' };
    if (nova !== loja) { entrada('loja_nome', loja, nova); loja = nova; }
  }
  if (!historico.length) return { status: 422, erro: 'Nada a corrigir: indique números ou loja diferentes.' };
  return { numeros, loja, historico };
}

/**
 * Atribuição automática (AUTO_NUMEROS do Base44): os próximos números livres do bloco da loja, um por voucher. Usados = consumos do razão e vouchers
 * de trocas não anuladas; reservados = números novos de pedidos de correção pendentes. Sem bloco → 422 (SEM_BLOCO); bloco esgotado → 422 (BLOCO_ESGOTADO).
 */
export function atribuirNumerosAuto(o: { movimentosDaLoja: MovimentoCupao[]; vouchersUsados: string[]; reservados: Iterable<string>; vouchers: number }):
  { numeros: string[]; bloco: string | null } | { erro: string; status: number; codigo: 'SEM_BLOCO' | 'BLOCO_ESGOTADO' } {
  const usados = numerosUsados(o.movimentosDaLoja, o.vouchersUsados);
  const blocos = blocosDaLoja(o.movimentosDaLoja, usados);
  if (!blocos.length) return { erro: 'Sem bloco de cupões atribuído a esta loja. Peça ao supervisor.', status: 422, codigo: 'SEM_BLOCO' };
  const p = proximosNumerosBloco(blocos, usados, new Set(o.reservados), o.vouchers);
  if (p.bloco_esgotado) return { erro: `Bloco de cupões esgotado (restantes: ${p.restantes}). Peça ao supervisor.`, status: 422, codigo: 'BLOCO_ESGOTADO' };
  return { numeros: p.numeros, bloco: p.bloco ? `${p.bloco.si}-${p.bloco.sf}` : null };
}
