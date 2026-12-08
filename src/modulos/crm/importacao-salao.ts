import { z } from 'zod';

/**
 * Importação de salões sem duplicar (réplica de oliveImportacaoSalao.ts do Base44), só regras puras:
 * normalização, deteção de duplicado (telefone, ou nome + bairro) e preenchimento só de campos vazios.
 */

const salaoSchema = z.object({
  nome: z.string().nullish(),
  telefone: z.string().nullish(),
  whatsapp: z.string().nullish(),
  endereco: z.string().nullish(),
  bairro: z.string().nullish(),
  instagram: z.string().nullish(),
  produtos: z.string().nullish(),
  potencial_comercial: z.string().nullish(),
  observacoes: z.string().nullish(),
});
export type Salao = z.input<typeof salaoSchema>;

/** Só dígitos, sem o prefixo 244. */
export function normalizarTelefone(tel: string | null | undefined): string {
  if (!tel) return '';
  return tel.replace(/\D/g, '').replace(/^244/, '');
}

/** Minúsculas e só a-z/0-9 (como o Base44: acentos e espaços saem). */
export function normalizarTexto(t: string | null | undefined): string {
  return (t ?? '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
}

/** Duplicado = mesmo telefone normalizado, ou mesmo nome e mesmo bairro (ambos preenchidos). */
export function encontrarDuplicado<T extends Salao>(existentes: readonly T[], novo: Salao): T | undefined {
  const s = salaoSchema.parse(novo);
  const tel = normalizarTelefone(s.telefone);
  const nome = normalizarTexto(s.nome);
  const bairro = normalizarTexto(s.bairro);
  return existentes.find((e) => {
    const telMatch = tel !== '' && normalizarTelefone(e.telefone) === tel;
    const nomeMatch = nome !== '' && bairro !== '' && normalizarTexto(e.nome) === nome && normalizarTexto(e.bairro) === bairro;
    return telMatch || nomeMatch;
  });
}

/** Só preenche o que está vazio no existente; nunca sobrepõe. Limites de tamanho do Base44. */
export function patchParcial(existente: Salao, novo: Salao): Record<string, string> {
  const s = salaoSchema.parse(novo);
  const patch: Record<string, string> = {};
  const poe = (campo: string, vazio: string | null | undefined, valor: string | null | undefined, max: number): void => {
    if (!vazio && valor) patch[campo] = valor.slice(0, max);
  };
  poe('telefone', existente.telefone, s.telefone, 60);
  poe('whatsapp', existente.whatsapp, s.whatsapp, 60);
  poe('endereco', existente.endereco, s.endereco, 300);
  poe('bairro', existente.bairro, s.bairro, 120);
  poe('instagram', existente.instagram, s.instagram, 100);
  poe('potencial_comercial', existente.potencial_comercial, s.produtos, 300);
  poe('observacoes', existente.observacoes, s.observacoes, 2000);
  return patch;
}

/** Decisão de importação: cria, ou atualiza o duplicado só com o que faltava. */
export function decidirImportacao<T extends Salao>(existentes: readonly T[], novo: Salao): { acao: 'criar' } | { acao: 'atualizar'; existente: T; patch: Record<string, string> } {
  const dup = encontrarDuplicado(existentes, novo);
  return dup ? { acao: 'atualizar', existente: dup, patch: patchParcial(dup, novo) } : { acao: 'criar' };
}
