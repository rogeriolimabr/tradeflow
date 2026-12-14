// Módulo de IA do núcleo (TIA): ponto único para chamar modelos. Adaptadores por fornecedor, modelo por tarefa
// (configuração, nunca fixo em cada chamada), saída validada com Zod, tempo limite, repetição limitada e registo
// de consumo. Sem chave → erro claro, nunca resposta inventada.
import { z } from 'zod';
import { ErroHttp } from './http.ts';

/** Modelo por tarefa: o valor 'padrao' é o modelo usado quando a tarefa não tem entrada própria. */
export interface ConfigIa {
  chave: string;
  modelos: Record<string, string>;
  tempoLimiteMs: number;
  tentativas: number;
  /** Máximo de pesquisas na web por chamada (ferramenta web_search). */
  maxPesquisas: number;
}

export const MODELO_PADRAO = 'claude-haiku-5-5';
/** Preço estimado em US$ por milhão de tokens (entrada/saída) — só para o dono ver o gasto, não é fatura. */
export const PRECOS_USD_POR_MILHAO: Record<string, { entrada: number; saida: number }> = {
  'claude-haiku-5-5': { entrada: 1, saida: 5 },
};
export const PRECO_PESQUISA_USD = 0.01;

export function lerConfigIa(env: Record<string, string | undefined> = process.env): ConfigIa {
  const modelos: Record<string, string> = { padrao: (env.TF_IA_MODELO ?? '').trim() || MODELO_PADRAO };
  for (const par of (env.TF_IA_MODELOS ?? '').split(',')) {
    const [tarefa, modelo] = par.split('=').map((s) => s.trim());
    if (tarefa && modelo) modelos[tarefa] = modelo;
  }
  return {
    chave: (env.ANTHROPIC_API_KEY ?? '').trim(),
    modelos,
    tempoLimiteMs: Math.max(1000, Number(env.TF_IA_TEMPO_LIMITE_MS) || 30000),
    tentativas: Math.min(5, Math.max(1, Number(env.TF_IA_TENTATIVAS) || 2)),
    maxPesquisas: Math.min(10, Math.max(0, Number(env.TF_IA_MAX_PESQUISAS) || 3)),
  };
}

export function modeloDaTarefa(cfg: ConfigIa, tarefa: string): string {
  return cfg.modelos[tarefa] ?? cfg.modelos.padrao ?? MODELO_PADRAO;
}

export interface PedidoFornecedor {
  modelo: string;
  sistema: string;
  utilizador: string;
  /** Imagens/documentos já guardados no Blob, por URL. */
  anexos: { tipo: 'imagem' | 'documento'; url: string }[];
  maxTokens: number;
  pesquisas: number;
  chave: string;
  sinal: AbortSignal;
}
export interface RespostaFornecedor {
  texto: string;
  tokensEntrada: number;
  tokensSaida: number;
  pesquisas: number;
}
/** Um fornecedor é só esta função: trocar de fornecedor não toca nos chamadores. */
export type Fornecedor = (p: PedidoFornecedor) => Promise<RespostaFornecedor>;

export class ErroIaTransitorio extends Error {}

const respostaAnthropic = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({
    input_tokens: z.number(),
    output_tokens: z.number(),
    server_tool_use: z.object({ web_search_requests: z.number().optional() }).optional(),
  }),
});

/** Adaptador da API de mensagens da Anthropic (Haiku por defeito, escolhido em ConfigIa). */
export const fornecedorAnthropic: Fornecedor = async (p) => {
  // tipo-unknown: corpo JSON do pedido à API do fornecedor, montado aqui e nunca lido de volta.
  const conteudo: Record<string, unknown>[] = p.anexos.map((a) =>
    a.tipo === 'imagem' ? { type: 'image', source: { type: 'url', url: a.url } } : { type: 'document', source: { type: 'url', url: a.url } },
  );
  conteudo.push({ type: 'text', text: p.utilizador });
  // tipo-unknown: idem, corpo JSON do pedido ao fornecedor.
  const corpo: Record<string, unknown> = {
    model: p.modelo,
    max_tokens: p.maxTokens,
    system: p.sistema,
    messages: [{ role: 'user', content: conteudo }],
  };
  if (p.pesquisas > 0) corpo.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: p.pesquisas }];
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': p.chave, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(corpo),
    signal: p.sinal,
  });
  if (r.status === 429 || r.status >= 500) throw new ErroIaTransitorio(`Fornecedor de IA indisponível (${r.status}).`);
  if (!r.ok) throw new ErroHttp(502, `O fornecedor de IA recusou o pedido (${r.status}).`);
  const d = respostaAnthropic.parse(await r.json());
  return {
    texto: d.content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join(''),
    tokensEntrada: d.usage.input_tokens,
    tokensSaida: d.usage.output_tokens,
    pesquisas: d.usage.server_tool_use?.web_search_requests ?? 0,
  };
};

export interface RegistoConsumo {
  modulo: string;
  funcao: string;
  modelo: string;
  tokensEntrada: number;
  tokensSaida: number;
  pesquisas: number;
  custoUsd: number;
  sucesso: boolean;
  erro: string;
}

export function custoEstimado(modelo: string, entrada: number, saida: number, pesquisas: number): number {
  const p = PRECOS_USD_POR_MILHAO[modelo];
  const tokens = p ? (entrada * p.entrada + saida * p.saida) / 1_000_000 : 0;
  return Math.round((tokens + pesquisas * PRECO_PESQUISA_USD) * 1e6) / 1e6;
}

export interface Dependencias {
  config?: ConfigIa;
  fornecedor?: Fornecedor;
  registar?: (r: RegistoConsumo) => void;
}

export interface OpcoesChamada<E extends z.ZodType> {
  modulo: string;
  funcao: string;
  /** Chave da tarefa para escolher o modelo na configuração. */
  tarefa?: string;
  sistema: string;
  utilizador: string;
  anexos?: PedidoFornecedor['anexos'];
  /** Esquema da saída estruturada: o modelo responde JSON e o resultado só sai se passar neste esquema. */
  saida: E;
  maxTokens?: number;
  pesquisas?: number;
}

/** Extrai o primeiro objeto/array JSON de um texto (o modelo pode rodeá-lo de prosa ou de ```). */
export function extrairJson(texto: string): string {
  const limpo = texto.replace(/```(?:json)?/gi, '');
  const i = limpo.search(/[[{]/);
  const j = Math.max(limpo.lastIndexOf('}'), limpo.lastIndexOf(']'));
  if (i < 0 || j < i) throw new ErroHttp(502, 'A IA não devolveu JSON.');
  return limpo.slice(i, j + 1);
}

/** Chama o modelo e devolve a saída validada. Nunca inventa resposta: sem chave ou resposta inválida → erro. */
export async function chamarIa<E extends z.ZodType>(op: OpcoesChamada<E>, dep: Dependencias = {}): Promise<z.output<E>> {
  const cfg = dep.config ?? lerConfigIa();
  const fornecedor = dep.fornecedor ?? fornecedorAnthropic;
  const modelo = modeloDaTarefa(cfg, op.tarefa ?? op.funcao);
  const base = { modulo: op.modulo, funcao: op.funcao, modelo };
  const falhar = (erro: string, status: number, mensagem: string): never => {
    dep.registar?.({ ...base, tokensEntrada: 0, tokensSaida: 0, pesquisas: 0, custoUsd: 0, sucesso: false, erro });
    throw new ErroHttp(status, mensagem);
  };
  if (!cfg.chave) return falhar('sem chave', 503, 'A IA não está configurada (falta a chave ANTHROPIC_API_KEY).');

  let ultimo = '';
  for (let n = 1; n <= cfg.tentativas; n++) {
    const ctl = new AbortController();
    const relogio = setTimeout(() => ctl.abort(), cfg.tempoLimiteMs);
    try {
      const r = await fornecedor({
        modelo,
        sistema: `${op.sistema}\nResponde apenas com JSON válido, sem texto extra.`,
        utilizador: op.utilizador,
        anexos: op.anexos ?? [],
        maxTokens: op.maxTokens ?? 1024,
        pesquisas: Math.min(op.pesquisas ?? 0, cfg.maxPesquisas),
        chave: cfg.chave,
        sinal: ctl.signal,
      });
      const custoUsd = custoEstimado(modelo, r.tokensEntrada, r.tokensSaida, r.pesquisas);
      const consumo = { ...base, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, pesquisas: r.pesquisas, custoUsd };
      let json: unknown; // tipo-unknown: JSON do modelo, validado pelo esquema a seguir
      try {
        json = JSON.parse(extrairJson(r.texto));
      } catch {
        dep.registar?.({ ...consumo, sucesso: false, erro: 'saída inválida' });
        throw new ErroHttp(502, 'A IA devolveu uma resposta que não é JSON válido.');
      }
      const v = op.saida.safeParse(json);
      if (!v.success) {
        dep.registar?.({ ...consumo, sucesso: false, erro: 'saída fora do esquema' });
        throw new ErroHttp(502, 'A IA devolveu uma resposta fora do formato esperado.');
      }
      dep.registar?.({ ...consumo, sucesso: true, erro: '' });
      return v.data;
    } catch (e) {
      if (e instanceof ErroHttp) throw e;
      ultimo = ctl.signal.aborted ? 'tempo limite' : e instanceof Error ? e.message : 'erro';
      if (!(e instanceof ErroIaTransitorio) && !ctl.signal.aborted) break;
    } finally {
      clearTimeout(relogio);
    }
  }
  return falhar(ultimo, 502, `A IA não respondeu (${ultimo}).`);
}
