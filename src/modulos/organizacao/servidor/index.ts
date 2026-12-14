// Parte de servidor da Organização: serviços que juntam regras puras e dados (ranking das campanhas).
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { Usuario } from '../../../nucleo/tipos.ts';
import type { LinhaRanking } from '../ranking-mais-ativo.ts';
import { dossieDaEmpresa, ErroDossie } from '../dossie-servidor.ts';
import type { Dossie } from '../dossie-executivo.ts';
import { rankingDaCampanha, ErroRanking } from '../ranking-campanha.ts';
import { candidatarVideo, ErroCandidatura } from '../candidatura-servidor.ts';
import { minhaCarteira, ErroCarteira, type MinhaCarteira } from '../carteira-servidor.ts';
import { debitarCarteiras, type DebitoGeral } from '../carteira-debito.ts';
import { pedirRecarga, type RecargaPedida, type PedidoRecarga } from '../carteira-recarga.ts';
import { abrirCarteiraPrimeiroMes, type PrimeiroMes } from '../carteira-primeiro-mes.ts';

type Nucleo = Parameters<typeof rankingDaCampanha>[0] & Parameters<typeof candidatarVideo>[0] & Parameters<typeof minhaCarteira>[0] & Parameters<typeof debitarCarteiras>[0] & Parameters<typeof abrirCarteiraPrimeiroMes>[0];

export type ServicosOrganizacao = { ranking(usuario: Usuario, consulta?: { campanha_id?: string }): { campanha_id: string; linhas: LinhaRanking[] };
  dossie(usuario: Usuario, consulta?: { empresa_id?: string; data_inicio?: string; data_fim?: string }): Dossie;
  minhaCarteira(usuario: Usuario, consulta?: { cliente_id?: string }): MinhaCarteira;
  pedirRecarga(usuario: Usuario, pedido: PedidoRecarga): RecargaPedida;
  debitarCarteiras(usuario: Usuario): DebitoGeral;
  carteiraPrimeiroMes(usuario: Usuario, entrada: { cliente_id: string }): PrimeiroMes;
  candidatarVideo(usuario: Usuario, entrada: { post_id: string; campanha_id: string }): { ok: true; participacao: Record<string, string | number | boolean | null | undefined> } };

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
  /** Candidata um vídeo da rede social a uma campanha (campanhasCandidatarVideo): cria a participação RECEBIDA. */
  function candidatarVideoServico(usuario: Usuario, entrada: { post_id: string; campanha_id: string }) {
    try {
      return { ok: true as const, participacao: candidatarVideo(nucleo, usuario, entrada) as unknown as Record<string, string | number | boolean | null | undefined> }; // tipo-unknown: registo genérico
    } catch (e) {
      if (e instanceof ErroCandidatura) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  /** Carteira pré-paga da própria empresa e movimentos recentes (getMyWallet). */
  function minhaCarteiraServico(usuario: Usuario, consulta: { cliente_id?: string } = {}) {
    try {
      return minhaCarteira(nucleo, usuario, consulta);
    } catch (e) {
      if (e instanceof ErroCarteira) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  /** Pedido de recarga pelo cliente: nasce PENDENTE, só o administrador aprova. */
  function pedirRecargaServico(usuario: Usuario, pedido: PedidoRecarga) {
    try {
      return pedirRecarga(nucleo, usuario, pedido);
    } catch (e) {
      if (e instanceof ErroCarteira) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  /** Débito diário de todas as carteiras (debitoDiarioWallets): só o administrador. */
  function debitarCarteirasServico(usuario: Usuario) {
    try {
      return debitarCarteiras(nucleo, usuario);
    } catch (e) {
      if (e instanceof ErroCarteira) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  /** Carteira do 1.º mês (criarWalletInicial): só o administrador. */
  function carteiraPrimeiroMesServico(usuario: Usuario, entrada: { cliente_id: string }) {
    try {
      return abrirCarteiraPrimeiroMes(nucleo, usuario, entrada.cliente_id);
    } catch (e) {
      if (e instanceof ErroCarteira) throw new ErroHttp(e.status, e.message);
      throw e;
    }
  }
  return { nome: 'organizacao', servicos: { ranking, dossie, candidatarVideo: candidatarVideoServico, minhaCarteira: minhaCarteiraServico, pedirRecarga: pedirRecargaServico, debitarCarteiras: debitarCarteirasServico, carteiraPrimeiroMes: carteiraPrimeiroMesServico } };
}
