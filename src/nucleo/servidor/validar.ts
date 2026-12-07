// Validação de entradas com Zod (decisão D14): todo o corpo de pedido passa por um esquema antes de ser usado.
// Os erros voltam por campo, em português, no mesmo formato que o resto da API (422 + erros).
import { z } from 'zod';
import { ErroHttp } from './http.ts';

/** Converte os problemas do Zod em { campo: mensagem } (o primeiro problema de cada campo). */
export function errosPorCampo(erro: z.ZodError): Record<string, string> {
  const erros: Record<string, string> = {};
  for (const p of erro.issues) {
    const campo = p.path.length ? p.path.map(String).join('.') : '_';
    erros[campo] ??= p.message;
  }
  return erros;
}

/** Valida um valor com o esquema; inválido → ErroHttp 422 com os erros por campo. */
// tipo-unknown: entrada externa ainda não validada — o Zod decide o tipo real a seguir.
export function validar<E extends z.ZodType>(esquema: E, valor: unknown): z.output<E> {
  const r = esquema.safeParse(valor);
  if (!r.success) throw new ErroHttp(422, 'Dados inválidos.', { erros: errosPorCampo(r.error) });
  return r.data;
}

/** Lê o corpo JSON do pedido e valida-o. Único caminho para uma rota .ts usar o corpo (D14). */
// tipo-unknown: o corpo JSON chega sem tipo; só sai daqui validado.
export async function corpoValidado<E extends z.ZodType>(ctx: { corpo: () => Promise<unknown> }, esquema: E): Promise<z.output<E>> {
  return validar(esquema, await ctx.corpo());
}
