// Parte de servidor da Organização: serviços que juntam regras puras e dados (ranking das campanhas).
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { LinhaRanking } from '../ranking-mais-ativo.ts';
import { dossieDaEmpresa, ErroDossie } from '../dossie-servidor.ts';
import type { Dossie } from '../dossie-executivo.ts';
import { rankingDaCampanha, ErroRanking } from '../ranking-campanha.ts';
import { candidatarVideo as candidatarVideoRegras, ErroCandidatura } from '../candidatura-servidor.ts';

type Nucleo = Parameters<typeof rankingDaCampanha>[0];

export type ServicosOrganizacao = { ranking(usuario: Usuario, consulta?: { campanha_id?: string }): { campanha_id: string; linhas: LinhaRanking[] };
  dossie(usuario: Usuario, consulta?: { empresa_id?: string; data_inicio?: string; data_fim?: string }): Dossie;
  candidatarVideo(usuario: Usuario, entrada?: { campanha_id?: string; post_id?: string }): { participacao_id: string; semana: string } };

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
  /** Dossiê executivo da empresa no período (gestão). */
  function dossie(usuario: Usuario, consulta: { empresa_id?: string; data_inicio?: string; data_fim?: string } = {}) {
    try {
      return dossieDaEmpresa(nucleo, usuario, consulta);
    } catch (e) {
      if (e instanceof ErroDossie) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  /** Candidata o vídeo do próprio post a uma campanha (campanhasCandidatarVideo). */
  function candidatarVideo(usuario: Usuario, entrada: { campanha_id?: string; post_id?: string } = {}) {
    try {
      return candidatarVideoRegras(nucleo, usuario, entrada);
    } catch (e) {
      if (e instanceof ErroCandidatura) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  return { nome: 'organizacao', servicos: { ranking, dossie, candidatarVideo } };
}
