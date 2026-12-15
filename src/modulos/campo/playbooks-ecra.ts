/** Regras puras do ecrã dos playbooks de execução (o servidor valida e grava as listas limpas; isto só lê e conta). */
import { listaDeComposicao, listaDePortfolio, listaDeTextos } from './playbook.ts';

export type PlaybookEcra = {
  id: string; acao_id?: string | null; cliente_nome?: string | null; marca?: string | null; resumo?: string | null;
  portfolio?: string | null; composicao_execucao?: string | null; checklist_qualidade?: string | null; argumentos_venda?: string | null;
  criado_em?: string | null;
};

export type ResumoPlaybook = { produtos: number; categorias: number; passos: number; argumentos: number; checklist: number };

/** Contagens de um playbook; listas inválidas contam zero. */
export function resumoDePlaybook(p: PlaybookEcra): ResumoPlaybook {
  const portfolio = listaDePortfolio(p.portfolio) ?? [];
  return {
    categorias: portfolio.length,
    produtos: portfolio.reduce((n, c) => n + c.produtos.length, 0),
    passos: (listaDeComposicao(p.composicao_execucao) ?? []).length,
    argumentos: (listaDeTextos(p.argumentos_venda) ?? []).length,
    checklist: (listaDeTextos(p.checklist_qualidade) ?? []).length,
  };
}

/** Cliente e marca por ordem alfabética; sem nome vão para o fim. */
export function ordenarPlaybooks<T extends PlaybookEcra>(lista: readonly T[]): T[] {
  const chave = (p: PlaybookEcra) => `${p.cliente_nome ?? ''}${p.marca ?? ''}`.trim().toLocaleLowerCase('pt');
  return [...lista].sort((a, b) => (chave(a) === '' ? 1 : 0) - (chave(b) === '' ? 1 : 0) || chave(a).localeCompare(chave(b), 'pt'));
}
