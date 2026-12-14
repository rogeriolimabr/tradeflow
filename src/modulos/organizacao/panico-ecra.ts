/** Regras puras do ecrã do Botão do Pânico (o servidor decide preço, estado e quem pediu; isto só orienta o ecrã). */
export type FormPanico = { loja_nome: string; produto: string; descricao: string; foto_url: string; telefone: string };
export type Gps = { latitude: number; longitude: number } | null;

export const FORM_PANICO_VAZIO: FormPanico = { loja_nome: '', produto: '', descricao: '', foto_url: '', telefone: '' };

/** Erros por campo (vazio = pode enviar): loja, produto e foto da gôndola vazia são obrigatórios. */
export function errosPanico(f: FormPanico): Partial<Record<'loja_nome' | 'produto' | 'foto_url', string>> {
  const e: Partial<Record<'loja_nome' | 'produto' | 'foto_url', string>> = {};
  if (!f.loja_nome.trim()) e.loja_nome = 'Indique a loja.';
  if (!f.produto.trim()) e.produto = 'Indique o produto em ruptura.';
  if (!f.foto_url.trim()) e.foto_url = 'Tire a foto da gôndola vazia.';
  return e;
}

// tipo-unknown: coordenada vinda do GPS do aparelho, validada aqui antes de usar.
const coordValida = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;

/** Só envia campos que o cliente pode fixar; preço, estado e solicitante nunca vão (são do servidor). GPS só se válido. */
export function corpoPedidoPanico(f: FormPanico, gps: Gps): Record<string, string | number> {
  const corpo: Record<string, string | number> = { loja_nome: f.loja_nome.trim(), produto: f.produto.trim(), foto_url: f.foto_url.trim() };
  if (f.descricao.trim()) corpo.descricao = f.descricao.trim();
  if (f.telefone.trim()) corpo.solicitante_telefone = f.telefone.trim();
  if (gps && coordValida(gps.latitude, 90) && coordValida(gps.longitude, 180)) { corpo.gps_lat = gps.latitude; corpo.gps_lng = gps.longitude; }
  return corpo;
}

export const ESTADO_PANICO: Record<string, { rotulo: string; cor: 'vermelho' | 'amarelo' | 'azul' | 'verde' | 'cinza' }> = {
  novo: { rotulo: 'Novo', cor: 'vermelho' },
  atribuido: { rotulo: 'Atribuído', cor: 'amarelo' },
  em_curso: { rotulo: 'Em curso', cor: 'azul' },
  resolvido: { rotulo: 'Resolvido', cor: 'verde' },
  cancelado: { rotulo: 'Cancelado', cor: 'cinza' },
};
export const estadoPanico = (estado: string) => ESTADO_PANICO[estado] ?? { rotulo: estado || 'Desconhecido', cor: 'cinza' as const };

/** Texto para partilhar (WhatsApp/Status): só dados reais do pedido; ligação ao mapa só com GPS. */
export function textoPartilhaPanico(p: { loja_nome: string; produto: string; gps_lat?: number | null; gps_lng?: number | null }): string {
  const mapa = typeof p.gps_lat === 'number' && typeof p.gps_lng === 'number' ? ` Local: https://maps.google.com/?q=${p.gps_lat},${p.gps_lng}` : '';
  return `Gôndola vazia em ${p.loja_nome}: falta ${p.produto}.${mapa}`;
}

export const ligacaoWhatsApp = (texto: string): string => `https://wa.me/?text=${encodeURIComponent(texto)}`;
