// Pedidos de acesso e contas sem perfil (PedidoAcessoCampo / ContaSemPerfilCampo): regras puras.
export const ESTADOS_PEDIDO = ['PENDENTE', 'APROVADO', 'REJEITADO', 'RESOLVIDO'] as const;
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const emailValido = (v: string): boolean => EMAIL.test(v.trim());

/** Um pedido nasce PENDENTE e só passa uma vez para APROVADO, REJEITADO ou RESOLVIDO. */
export function erroDeTransicaoPedido(de: string, para: string): string | null {
  if (!(ESTADOS_PEDIDO as readonly string[]).includes(para)) return 'Estado inválido.';
  if (de !== 'PENDENTE') return 'Este pedido já foi tratado e não se altera.';
  if (para === 'PENDENTE') return 'Escolha aprovar, rejeitar ou resolver.';
  return null;
}

/** Marcar uma conta como duplicada exige o e-mail correto, válido e diferente do da conta. */
export function errosDuplicada(email: string, emailCorreto: string): Record<string, string> {
  const e = emailCorreto.trim().toLowerCase();
  if (!e) return { email_correto: 'Indique o e-mail correto.' };
  if (!emailValido(e)) return { email_correto: 'E-mail correto inválido.' };
  if (e === email.trim().toLowerCase()) return { email_correto: 'O e-mail correto tem de ser diferente do da conta.' };
  return {};
}
