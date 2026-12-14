// Regras puras da TV TradeFlow (réplica de CanalTVTradeFlow, ConteudoTVCowbell e AnuncioTVCowbell do Base44, app Campo).
import { chaveBusca } from '../../nucleo/texto.ts';

export const CATEGORIAS_TV = ['ABERTURA', 'INSTITUCIONAL', 'COMMERCIAL', 'EPISODIO', 'TREINAMENTO', 'INFORMACAO', 'DOCUMENTO', 'FOTO_ACAO', 'MOTIVACAO'] as const;
export const TIPOS_ANUNCIO_TV = ['info', 'alerta', 'urgente', 'promocao', 'destaque'] as const;
export const ORIGENS_VIDEO_TV = ['GRAVACAO', 'GALERIA', 'ADMIN'] as const;
/** Origens que uma pessoa do terreno pode declarar (ADMIN é só de quem gere). */
export const ORIGENS_TERRENO_TV = ['GRAVACAO', 'GALERIA'] as const;

/** Cor em hexadecimal (#RGB ou #RRGGBB). */
export const corValida = (s: string): boolean => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());
/** Endereço de ficheiro/ligação: https://… ou ficheiro guardado pelo TradeFlow (arq:…). */
export const enderecoValido = (s: string): boolean => /^https:\/\/[^\s"'<>]{4,600}$/.test(s) || /^arq:[^\s"'<>]{1,300}$/.test(s);
/** Mesmo nome de canal, sem distinguir maiúsculas nem acentos. */
export const mesmoNomeCanal = (a: string, b: string): boolean => chaveBusca(a.trim()) === chaveBusca(b.trim());

function enderecos(o: Record<string, string>, erros: Record<string, string>): void {
  for (const [campo, valor] of Object.entries(o)) {
    if (valor.trim() && !enderecoValido(valor.trim())) erros[campo] = 'Use um endereço https:// ou um ficheiro enviado para o TradeFlow.';
  }
}

export function errosCanalTv(o: { nome: string; corPrincipal: string; corDestaque: string; enderecos: Record<string, string> }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!o.nome.trim()) erros.nome = 'Indique o nome do canal.';
  else if (o.nome.trim().length > 120) erros.nome = 'O nome pode ter até 120 letras.';
  if (o.corPrincipal.trim() && !corValida(o.corPrincipal)) erros.cor_principal = 'Cor inválida; use por exemplo #C8102E.';
  if (o.corDestaque.trim() && !corValida(o.corDestaque)) erros.cor_destaque = 'Cor inválida; use por exemplo #D4AF37.';
  enderecos(o.enderecos, erros);
  return erros;
}

/** Lista JSON de textos curtos (vantagens do produto); outra forma ⇒ null. */
// tipo-unknown: JSON vindo do cliente, validado dentro da função
export function lerVantagensTv(bruto: unknown): string[] | null {
  let v: unknown; // tipo-unknown: JSON do cliente, validado a seguir
  try { v = JSON.parse(String(bruto)); } catch { return null; }
  return Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= 200) ? (v as string[]).map((x) => x.trim()) : null;
}

export type EntradaConteudoTv = { categoria: string; canal: string; duracao: number; origem: string; enderecos: Record<string, string>; vantagens: string[] | null };

/** Erros de um conteúdo da TV: categoria conhecida; só a INSTITUCIONAL pode ficar sem canal; duração ≥ 0; endereços https/arq. */
export function errosConteudoTv(o: EntradaConteudoTv): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!(CATEGORIAS_TV as readonly string[]).includes(o.categoria)) erros.categoria = 'Categoria desconhecida.';
  if (!o.canal.trim() && o.categoria !== 'INSTITUCIONAL') erros.canal = 'Escolha o canal (só a categoria Institucional pode ficar sem canal).';
  if (!Number.isFinite(o.duracao) || o.duracao < 0 || o.duracao > 86400) erros.duracao = 'A duração tem de estar entre 0 e 86400 segundos.';
  if (!(ORIGENS_VIDEO_TV as readonly string[]).includes(o.origem)) erros.origem_video = 'Origem do vídeo desconhecida.';
  if (!o.vantagens) erros.produto_vantagens_json = 'Envie uma lista JSON de textos (até 20, cada um até 200 letras).';
  enderecos(o.enderecos, erros);
  return erros;
}

export function errosAnuncioTv(o: { titulo: string; mensagem: string; tipo: string; exibeDe: string; exibeAte: string; enderecos: Record<string, string> }): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!o.titulo.trim()) erros.titulo = 'Indique o título.';
  else if (o.titulo.trim().length > 200) erros.titulo = 'O título pode ter até 200 letras.';
  if (!o.mensagem.trim()) erros.mensagem = 'Escreva a mensagem.';
  else if (o.mensagem.trim().length > 2000) erros.mensagem = 'A mensagem pode ter até 2000 letras.';
  if (!(TIPOS_ANUNCIO_TV as readonly string[]).includes(o.tipo)) erros.tipo = 'Tipo de anúncio desconhecido.';
  if (o.exibeDe && o.exibeAte && o.exibeAte < o.exibeDe) erros.exibe_ate = 'A data final não pode ser anterior à inicial.';
  enderecos(o.enderecos, erros);
  return erros;
}

/** Um anúncio aparece na TV se estiver ativo e hoje (dia de Luanda) estiver dentro da janela exibe_de…exibe_ate (vazios = sem limite). */
export function anuncioNaJanela(a: { ativo: boolean; exibeDe: string; exibeAte: string }, hoje: string): boolean {
  if (!a.ativo) return false;
  if (a.exibeDe && hoje < a.exibeDe) return false;
  if (a.exibeAte && hoje > a.exibeAte) return false;
  return true;
}

/** Duração de uma sessão da TV em segundos inteiros (nunca negativa; datas inválidas dão 0). */
export function duracaoSessaoTv(entrouEm: string, saiuEm: string): number {
  const a = Date.parse(entrouEm); const b = Date.parse(saiuEm);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / 1000));
}
