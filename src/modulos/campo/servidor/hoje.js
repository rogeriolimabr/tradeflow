// O "dia de trabalho" do promotor, num só pedido, para o telemóvel guardar e usar sem internet:
// roteiro do dia, visitas de hoje, visita aberta, ponto de hoje e o catálogo ativo para o levantamento.
import { ErroHttp, ehErroHttp } from '../../../nucleo/servidor/http.ts';
import { dataDeLuanda, diaDaSemana } from '../regras.js';

export function criarHoje({ registros }) {
  /** Lista com o escopo do usuário; sem permissão de leitura devolve lista vazia. */
  function lista(usuario, recurso, filtros = {}) {
    try {
      return registros.filtrar(usuario, recurso, filtros);
    } catch (e) {
      if (ehErroHttp(e) && e.status === 403) return [];
      throw e;
    }
  }

  function hoje(usuario, { data } = {}) {
    if (!usuario.empresa_id) throw new ErroHttp(422, 'O dia de trabalho é por empresa: entre com um acesso de empresa.');
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(String(data ?? '')) ? data : dataDeLuanda();
    const meu = usuario.colaborador_id ? { colaborador_id: usuario.colaborador_id } : {};
    const roteiro = lista(usuario, 'roteiros', { ...meu, dia_semana: diaDaSemana(dia), ativo: 'true' })
      .sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
    const lojas = lista(usuario, 'lojas', { status: 'ATIVA' })
      .map(({ id, nome, rede, latitude, longitude, geofence_metros }) => ({ id, nome, rede, latitude, longitude, geofence_metros }));
    const visitas = registros.enriquecer('visitas', lista(usuario, 'visitas', { ...meu, data: dia }));
    const produtos = lista(usuario, 'produtos', { status: 'ATIVO' })
      .map(({ id, nome, ean, embalagem, preco_kz }) => ({ id, nome, ean, embalagem, preco_kz }))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const [registoPonto] = lista(usuario, 'ponto', { ...meu, data: dia, anulado: 'false' });
    const aberta = visitas.find((v) => v.status === 'EM_CURSO') ?? null;
    // O que já foi feito na visita aberta (para o telemóvel continuar de onde parou).
    const levantados = aberta ? Object.fromEntries(lista(usuario, 'levantamentos', { visita_id: aberta.id }).map((l) => [l.produto_id, l.situacao])) : {};
    const fotos = aberta ? [...new Set(lista(usuario, 'fotos_visita', { visita_id: aberta.id }).map((f) => f.tipo))] : [];
    return {
      data: dia,
      dia_semana: diaDaSemana(dia),
      colaborador_id: usuario.colaborador_id ?? null,
      roteiro: roteiro.map((r) => ({ id: r.id, loja_id: r.loja_id, ordem: r.ordem })),
      lojas,
      visitas,
      visita_aberta: aberta ? { ...aberta, _levantados: levantados, _fotos: fotos } : null,
      ponto: registoPonto ?? null,
      produtos,
      gerado_em: new Date().toISOString(),
    };
  }

  return { hoje };
}
