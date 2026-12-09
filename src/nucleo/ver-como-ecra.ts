// «Ver como função» (TVERCOMO), regras puras do ecrã: texto da faixa e opções do diálogo.
export interface FaixaVerComo { funcao: string; funcao_nome: string; empresa_nome: string }

/** Texto fixo da faixa no topo de todas as telas. */
export const textoFaixaVerComo = (f: FaixaVerComo): string => `A ver como: ${f.funcao_nome || f.funcao} — ${f.empresa_nome}`;

/** Funções que se podem escolher: só as ativas, por ordem alfabética. */
export function opcoesDeFuncao(funcoes: readonly { chave: string; nome: string; ativo?: boolean }[]): { valor: string; rotulo: string }[] {
  return funcoes
    .filter((f) => f.ativo !== false)
    .map((f) => ({ valor: f.chave, rotulo: f.nome || f.chave }))
    .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt'));
}

/** O botão «Começar» só liga com empresa e função escolhidas. */
export const podeComecarVerComo = (empresaId: string, funcao: string): boolean => empresaId.trim() !== '' && funcao.trim() !== '';
