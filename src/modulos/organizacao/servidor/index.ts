// Parte de servidor da Organização: serviços que juntam regras puras e dados (ranking das campanhas).
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { LinhaRanking } from '../ranking-mais-ativo.ts';
import { rankingDaCampanha, ErroRanking } from '../ranking-campanha.ts';

type Nucleo = Parameters<typeof rankingDaCampanha>[0];

export type ServicosOrganizacao = { ranking(usuario: Usuario, consulta?: { campanha_id?: string }): { campanha_id: string; linhas: LinhaRanking[] } };

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    organizacao: ServicosOrganizacao;
  }
}

export function criarServidorOrganizacao(nucleo: Nucleo) {
  /** Ranking MAIS_ATIVO de uma campanha (campanha_id obrigatório). Erros das regras viram erros HTTP. */
  function ranking(usuario: Usuario, { campanha_id: campanhaId }: { campanha_id?: string } = {}) {
    if (!campanhaId) throw new ErroHttp(422, 'Indique a campanha (campanha_id).');
    try {
      return { campanha_id: campanhaId, linhas: rankingDaCampanha(nucleo, usuario, campanhaId) };
    } catch (e) {
      if (e instanceof ErroRanking) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  return { nome: 'organizacao', servicos: { ranking } };
}
