import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { TIPO_PONTO, SITUACAO_PONTO, ORIGEM_PONTO } from '../opcoes.js';
import { tipoPermitido, erroAnulacao, anulacaoNova } from '../ponto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa, minutosEntre, dataDeLuanda } from '../regras.js';

/** Ponto digital: entrada e saída do dia (com GPS e foto), faltas, folgas e anulações. */
export const ponto = definirRecurso({
  nome: 'ponto',
  rotulo: 'Ponto digital',
  singular: 'Registo de ponto',
  icone: 'relogio',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Um registo por colaborador e dia. Anular exige motivo e fica no histórico.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true, ajuda: 'O promotor regista sempre o seu próprio ponto.' },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_PONTO, padrao: 'NORMAL', obrigatorio: true, lista: true, filtro: true },
    { nome: 'situacao', rotulo: 'Situação', tipo: 'enum', opcoes: SITUACAO_PONTO, padrao: 'EM_ABERTO', lista: true, filtro: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: ORIGEM_PONTO, padrao: 'APP', filtro: true },
    { nome: 'entrada_em', rotulo: 'Entrada', tipo: 'dataHora', lista: true },
    { nome: 'saida_em', rotulo: 'Saída', tipo: 'dataHora', lista: true },
    { nome: 'horas_trabalhadas', rotulo: 'Horas trabalhadas', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', filtro: true },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'foto_entrada', rotulo: 'Foto da entrada', tipo: 'imagem' },
    { nome: 'foto_saida', rotulo: 'Foto da saída', tipo: 'imagem' },
    { nome: 'anulado', rotulo: 'Anulado', tipo: 'booleano', filtro: true, secao: 'Anulação' },
    { nome: 'motivo_anulacao', rotulo: 'Motivo da anulação', tipo: 'textoLongo', secao: 'Anulação' },
    { nome: 'anulado_por', rotulo: 'Anulado por', tipo: 'texto', max: 120, somenteLeitura: true, secao: 'Anulação' },
    { nome: 'anulado_em', rotulo: 'Anulado em', tipo: 'dataHora', somenteLeitura: true, secao: 'Anulação' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id']],
  escopo: escopoDoColaborador,
  validar(r) {
    const erros = {};
    if (r.anulado && vazio(r.motivo_anulacao)) erros.motivo_anulacao = 'Diga porque está a anular.';
    if (r.entrada_em && r.saida_em && r.saida_em < r.entrada_em) erros.saida_em = 'A saída não pode ser antes da entrada.';
    return erros;
  },
  pendencias: [
    { chave: 'sem_saida', rotulo: 'Entrada sem saída', teste: (r) => !r.anulado && r.tipo === 'NORMAL' && r.entrada_em && !r.saida_em && r.data < dataDeLuanda() },
    { chave: 'falta', rotulo: 'Falta', teste: (r) => !r.anulado && r.tipo === 'FALTA' },
  ],
  distribuicoes: [{ titulo: 'Registos por tipo', campo: 'tipo', filtro: (r) => !r.anulado }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode, servicos } = ctx;
      const semColaborador = fixarColaborador(ctx);
      if (semColaborador) erros.colaborador_id = semColaborador;
      else if (vazio(final.colaborador_id)) erros.colaborador_id = 'Escolha o colaborador.';
      if (!veEquipa(pode)) {
        // Anular, mudar a situação ou a origem é decisão do supervisor.
        for (const k of ['anulado', 'motivo_anulacao', 'situacao', 'origem']) {
          if (!(k in valores)) continue;
          delete valores[k];
          final[k] = atual?.[k] ?? null;
        }
        if (!atual) {
          const base = { origem: 'APP', situacao: 'EM_ABERTO', anulado: false };
          Object.assign(valores, base);
          Object.assign(final, base);
        }
      }
      const erroTipo = tipoPermitido(veEquipa(pode), final.tipo);
      if (erroTipo) erros.tipo = erroTipo;
      // Anulação: só faltas; quem e quando vêm do servidor; não se desfaz.
      const erroAnul = erroAnulacao(atual ?? null, final);
      if (erroAnul) erros[erroAnul.campo] = erroAnul.texto;
      else if (anulacaoNova(atual ?? null, final)) {
        valores.anulado_por = usuario.nome ?? usuario.email ?? usuario.id;
        valores.anulado_em = new Date().toISOString();
      }
      if (vazio(final.data)) { valores.data = dataDeLuanda(final.entrada_em ?? new Date()); final.data = valores.data; }
      const valido = (r) => !r.anulado && !['DUPLICADA', 'INVALIDADA'].includes(r.situacao);
      if (final.colaborador_id && valido(final) && !erros.colaborador_id) {
        const outro = servicos.registros.filtrar(usuario, 'ponto', { colaborador_id: final.colaborador_id, data: final.data })
          .find((r) => r.id !== atual?.id && valido(r));
        if (outro) erros.data = 'Já existe um registo de ponto para este dia.';
      }
      const minutos = minutosEntre(final.entrada_em, final.saida_em);
      valores.horas_trabalhadas = minutos === null ? null : Math.round((minutos / 60) * 100) / 100;
      if (['EM_ABERTO', 'REGISTADO'].includes(final.situacao ?? 'EM_ABERTO') && !vazio(final.saida_em)) valores.situacao = 'FECHADO';
    },
  },
});
