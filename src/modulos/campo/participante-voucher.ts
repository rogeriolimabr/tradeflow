// Regras puras do participante da troca de vouchers (réplica de ParticipanteVoucher do Base44). Não lê nem grava nada.
import { z } from 'zod';
import { calcularVouchersLista } from './mecanica-voucher.ts';
import type { ItemEmbalagem } from './mecanica-voucher.ts';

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
