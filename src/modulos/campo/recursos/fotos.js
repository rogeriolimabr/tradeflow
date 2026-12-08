import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { TIPO_FOTO, ARQUIVO_TIPO, CLASSIFICACAO_EXPOSICAO, ESTADO_EXPOSICAO } from '../opcoes.js';
import { expiraEm } from '../fotos-evidencia.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';

/** Fotos das visitas (fachada, antes/depois, ponto extra, concorrência, prova). */
export const fotosVisita = definirRecurso({
  nome: 'fotos_visita',
  rotulo: 'Fotos das visitas',
  singular: 'Foto',
  icone: 'camara',
  campoTitulo: 'tipo',
  ordemPadrao: '-tirada_em',
  descricao: 'Evidências fotográficas de cada visita. Os pontos extra são confirmados pelo supervisor.',
  campos: [
    { nome: 'arquivo', rotulo: 'Foto', tipo: 'imagem', lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_FOTO, obrigatorio: true, lista: true, filtro: true },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'tirada_em', rotulo: 'Tirada em', tipo: 'dataHora', lista: true },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'arquivo_tipo', rotulo: 'Tipo de ficheiro', tipo: 'enum', opcoes: ARQUIVO_TIPO, padrao: 'IMAGEM' },
    { nome: 'url_origem', rotulo: 'Foto no sistema antigo', tipo: 'imagem', somenteLeitura: true },
    { nome: 'classificacao_exposicao', rotulo: 'Classificação da exposição', tipo: 'enum', opcoes: CLASSIFICACAO_EXPOSICAO, secao: 'Avaliação do supervisor' },
    { nome: 'estado_exposicao', rotulo: 'Estado da exposição', tipo: 'enum', opcoes: ESTADO_EXPOSICAO, filtro: true, secao: 'Avaliação do supervisor' },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo' },
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'dataHora', somenteLeitura: true, ajuda: 'Só do servidor: 35 dias depois de tirada.' },
    { nome: 'arquivado_motivo', rotulo: 'Motivo do arquivo', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'arquivado_em', rotulo: 'Arquivada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'arquivado_por', rotulo: 'Arquivada por', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id']],
  escopo: escopoDoColaborador,
  validar: (r) => (vazio(r.arquivo) && vazio(r.url_origem) ? { arquivo: 'Tire ou escolha a foto.' } : {}),
  pendencias: [
    { chave: 'exposicao_a_confirmar', rotulo: 'Exposição por confirmar', teste: (r) => r.tipo === 'PONTO_EXTRA' && (vazio(r.estado_exposicao) || r.estado_exposicao === 'A_CONFIRMAR') },
    { chave: 'sem_visita', rotulo: 'Sem visita', teste: (r) => vazio(r.visita_id) },
  ],
  distribuicoes: [{ titulo: 'Fotos por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      if (!veEquipa(pode)) for (const k of ['classificacao_exposicao', 'estado_exposicao']) if (k in valores && atual) erros[k] = 'Só o supervisor avalia a exposição.';
      if (atual?.arquivado) { erros.tipo = 'Foto arquivada como evidência: não se altera.'; return; }
      for (const k of ['expira_em', 'arquivado_motivo', 'arquivado_em', 'arquivado_por']) {
        valores[k] = atual?.[k] ?? null; final[k] = valores[k];
      }
      if (!atual) { valores.expira_em = expiraEm(new Date()); final.expira_em = valores.expira_em; }
      if (vazio(final.tirada_em) && !atual) { valores.tirada_em = new Date().toISOString(); final.tirada_em = valores.tirada_em; }
      if (vazio(final.visita_id) || erros.visita_id) return;
      let visita = null;
      try { visita = servicos.registros.obterNoEscopo(usuario, 'visitas', final.visita_id); } catch { erros.visita_id = 'Visita inexistente ou de outra pessoa.'; return; }
      for (const k of ['loja_id', 'colaborador_id']) { valores[k] = visita[k] ?? null; final[k] = valores[k]; }
    },
  },
});
