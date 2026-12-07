// Validação de registros a partir das declarações dos módulos.
// Mesma regra no navegador (feedback imediato) e no servidor (decide).
import type { Dados, Erros } from './tipos.ts';
import { RECURSOS } from './registro.ts';
import { normalizarCampo } from './tipos-campo.ts';
import { vazio } from './texto.ts';

export { normalizarCampo };

export interface OpcoesValidacao {
  atual?: Dados | null;
  podeAdmin?: boolean;
}

export function validarRegistro(nomeRecurso: string, entrada: Dados | null | undefined, { atual = null, podeAdmin = false }: OpcoesValidacao = {}): { valores: Dados; erros: Erros } {
  const def = RECURSOS[nomeRecurso];
  if (!def) throw new Error(`Recurso desconhecido: ${nomeRecurso}`);
  const valores: Dados = {};
  const erros: Erros = {};
  const dados: Dados = entrada && typeof entrada === 'object' ? entrada : {};

  for (const c of def.campos) {
    if (c.somenteLeitura) continue;
    if (c.apenasAdmin && !podeAdmin) continue;
    if (!Object.prototype.hasOwnProperty.call(dados, c.nome)) {
      if (!atual && c.padrao !== undefined) valores[c.nome] = c.padrao;
      continue;
    }
    const r = normalizarCampo(c, dados[c.nome]);
    if (r.erro !== undefined) erros[c.nome] = r.erro;
    else valores[c.nome] = r.valor;
  }

  const final: Dados = { ...(atual ?? {}), ...valores };
  for (const c of def.campos) {
    if (c.obrigatorio && vazio(final[c.nome]) && !erros[c.nome]) erros[c.nome] = 'Campo obrigatório.';
  }
  if (typeof def.validar === 'function') Object.assign(erros, def.validar(final));
  return { valores, erros };
}
