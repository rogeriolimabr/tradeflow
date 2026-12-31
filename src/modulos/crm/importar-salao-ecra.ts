/** Regras puras do ecrã de importação de salões (T62g). O servidor (crm.importarSalao) continua a decidir; isto só orienta o formulário. */

export const CAMPOS_SALAO = ['nome', 'telefone', 'whatsapp', 'endereco', 'bairro', 'instagram', 'observacoes'] as const;
export type CampoSalao = (typeof CAMPOS_SALAO)[number];
export type CamposSalao = Partial<Record<CampoSalao, string>>;
export type CorpoImportacao = Partial<Record<CampoSalao, string>> & { empresa_id?: string };
export type ResultadoImportacao = { acao: 'criado' | 'atualizado' | 'igual'; cliente?: { nome?: string | null } };

const LIMITES: Record<CampoSalao, number> = { nome: 120, telefone: 60, whatsapp: 60, endereco: 300, bairro: 120, instagram: 100, observacoes: 2000 };

/** Corpo do pedido: textos aparados, vazios fora; exige nome ou telefone e respeita os limites do servidor. Admin leva a empresa ativa. */
export function corpoImportacaoSalao(campos: CamposSalao, empresaId?: string | null): { corpo: CorpoImportacao } | { erro: string } {
  const corpo: CorpoImportacao = {};
  for (const c of CAMPOS_SALAO) {
    const v = String(campos[c] ?? '').trim();
    if (!v) continue;
    if (v.length > LIMITES[c]) return { erro: `${c === 'nome' ? 'O nome' : `O campo ${c}`} excede ${LIMITES[c]} caracteres.` };
    corpo[c] = v;
  }
  if (!corpo.nome && !corpo.telefone) return { erro: 'Indique o nome ou o telefone do salão.' };
  if (empresaId) corpo.empresa_id = empresaId;
  return { corpo };
}

/** Frase para o resultado da importação (criou, completou ou já estava igual). */
export function mensagemImportacao(r: ResultadoImportacao): string {
  const nome = r.cliente?.nome ? ` «${r.cliente.nome}»` : '';
  if (r.acao === 'criado') return `Salão${nome} criado como prospeto.`;
  if (r.acao === 'atualizado') return `Salão${nome} já existia: só se completaram os campos vazios.`;
  return `Salão${nome} já existia e não havia nada a completar.`;
}
