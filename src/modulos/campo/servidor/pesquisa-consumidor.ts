// Perguntas da pesquisa do consumidor para uma ação (gerar_pesquisa de pesquisaConsumidorCampo): lê o banco com o escopo do utilizador.
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import { perguntasDoConsumidor, type PerguntaConsumidor } from '../pesquisa-extra.ts';

type Servicos = { registros: { filtrar(u: Usuario, r: string, f?: Record<string, string>): Registro[]; obterNoEscopo(u: Usuario, r: string, id: string): Registro } };

export function criarPesquisaConsumidor({ registros }: Servicos) {
  function perguntasConsumidor(usuario: Usuario, q: { acao_id?: string }): { perguntas: PerguntaConsumidor[] } {
    const acaoId = String(q.acao_id ?? '').trim();
    if (!acaoId) throw new ErroHttp(422, 'Indica a ação.');
    try { registros.obterNoEscopo(usuario, 'acoes_campo', acaoId); } catch { throw new ErroHttp(404, 'Ação inexistente.'); }
    const banco = registros.filtrar(usuario, 'banco_perguntas_pesquisa', { funcao_alvo: 'CONSUMIDOR', ativo: 'true' });
    return { perguntas: perguntasDoConsumidor(banco as unknown as Parameters<typeof perguntasDoConsumidor>[0], acaoId) }; // tipo-unknown: registo genérico do banco, lido só pelos campos da regra
  }
  return { perguntasConsumidor };
}
