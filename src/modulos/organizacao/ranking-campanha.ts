// Ranking MAIS_ATIVO de uma campanha (T40j): lê os registos do servidor e liga montarEntradaRanking ao ranking.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { montarEntradaRanking } from './recolha-ranking.ts';
import { atividadePorColaborador, rankingMaisAtivo, type LinhaRanking } from './ranking-mais-ativo.ts';

type Leitor = {
  store: { obter(recurso: string, id: string): Registro | null; todos(recurso: string): Registro[] };
  registros: { exigir(usuario: Usuario, acao: string, recurso: string): void };
};
export class ErroRanking extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}

type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso

/** Ranking de uma campanha MAIS_ATIVO: só quem pode ler campanhas; fora do admin, só campanhas da própria empresa. */
export function rankingDaCampanha(s: Leitor, usuario: Usuario, campanhaId: string): LinhaRanking[] {
  s.registros.exigir(usuario, 'ler', 'campanhas_gamificacao');
  const camp = s.store.obter('campanhas_gamificacao', campanhaId);
  if (!camp || camp.arquivado) throw new ErroRanking(404, 'Campanha inexistente.');
  if (!ehAdmin(usuario) && camp.cliente_id !== usuario.empresa_id) throw new ErroRanking(404, 'Campanha inexistente.');
  if (camp.tipo !== 'MAIS_ATIVO') throw new ErroRanking(422, 'Ranking só em campanhas do tipo Mais ativo.');
  const empresa = String(camp.cliente_id);
  const da = (recurso: string) => s.store.todos(recurso).filter((r) => r.empresa_id === empresa).map(campos);
  const entrada = montarEntradaRanking({
    campanha: { data_inicio: String(camp.data_inicio), data_fim: String(camp.data_fim) },
    colaboradores: da('colaboradores').map((c) => ({ id: String(c.id), status: String(c.status ?? '') })),
    checks: da('checks_diarios'),
    // Venda do campo: vendedor = colaborador_id, valor = valor_total_kz.
    vendas: da('vendas').map((v) => ({ ...v, vendedor_id: v.colaborador_id, valor_liquido: v.valor_total_kz })),
    presencas: da('presencas'),
    ocorrencias: da('ocorrencias'),
  });
  return rankingMaisAtivo(atividadePorColaborador(entrada));
}
