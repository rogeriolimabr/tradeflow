import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

const RECURSO = 'cobrancas_pendencias';
const hojeEmLuanda = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
/** Campos que só a equipa (quem cria cobranças) altera; o colaborador só responde. */
const SO_EQUIPA = ['colaborador_id', 'data', 'resumo', 'total_pendencias'] as const;

/**
 * Cobrança de pendências (réplica de CobrancaPendencia / MinhasPendencias do Base44):
 * a equipa abre uma por colaborador e dia; o colaborador responde com texto e/ou foto e fica resolvida.
 */
export const cobrancasPendencias = definirRecurso({
  nome: RECURSO,
  rotulo: 'Minhas pendências',
  singular: 'Cobrança de pendências',
  icone: 'checklist',
  campoTitulo: 'data',
  ordemPadrao: '-data',
  descricao: 'Pendências do dia de cada colaborador e a resposta (texto ou foto) que as resolve.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, lista: true, filtro: true },
    { nome: 'resumo', rotulo: 'Resumo', tipo: 'textoLongo' },
    { nome: 'total_pendencias', rotulo: 'Total de pendências', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('EM_RESOLUCAO', 'Em resolução', 'azul'), op('RESOLVIDO', 'Resolvido', 'verde')], padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'resposta_mensagem', rotulo: 'Como resolveu', tipo: 'texto', max: 1000, secao: 'Resposta' },
    { nome: 'resposta_foto', rotulo: 'Print / foto', tipo: 'imagem', secao: 'Resposta' },
    { nome: 'respondido_em', rotulo: 'Respondido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Resposta' },
    { nome: 'respondido_por', rotulo: 'Respondido por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Resposta' },
  ],
  unicos: [['colaborador_id', 'data']],
  // Quem cria cobranças (equipa) vê todas; o colaborador só vê as suas.
  escopo: (registro, { usuario, pode }) => pode('criar', RECURSO) || (!!usuario.colaborador_id && registro.colaborador_id === usuario.colaborador_id),
  pendencias: [
    { chave: 'por_resolver', rotulo: 'Cobranças por resolver', teste: (r) => r.status !== 'RESOLVIDO' },
  ],
  distribuicoes: [{ titulo: 'Cobranças por estado', campo: 'status' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, pode } = ctx;
      const equipa = pode('criar', RECURSO);
      if (!atual) {
        valores.data = hojeEmLuanda(); final.data = valores.data; // o dia é o do servidor
        valores.status = 'PENDENTE'; final.status = 'PENDENTE';
      } else {
        valores.data = atual.data; final.data = atual.data;
        if (!equipa) {
          // O colaborador só responde: não mexe em quem, quando nem no que lhe é cobrado.
          for (const k of SO_EQUIPA) if (k in valores && valores[k] !== atual[k]) erros[k] = 'Só a equipa altera a cobrança; responda com texto ou foto.';
          if (atual.status === 'RESOLVIDO') erros.status = 'Esta cobrança já está resolvida. Só a equipa a reabre.';
          if (valores.status === 'PENDENTE' || (valores.status !== undefined && !['EM_RESOLUCAO', 'RESOLVIDO'].includes(String(valores.status)))) erros.status = 'Só pode marcar a cobrança como em resolução ou resolvida.';
        }
      }
      // Resolver exige prova: texto e/ou foto (a página original não deixa enviar vazio).
      if (final.status === 'RESOLVIDO' && vazio(final.resposta_mensagem) && vazio(final.resposta_foto)) erros.resposta_mensagem = 'Descreva como resolveu ou anexe uma foto.';
      // Quem responde fica registado, com a hora do servidor.
      const mudouResposta = !atual || valores.resposta_mensagem !== atual.resposta_mensagem || valores.resposta_foto !== atual.resposta_foto;
      if ((valores.resposta_mensagem !== undefined || valores.resposta_foto !== undefined) && mudouResposta && (!vazio(final.resposta_mensagem) || !vazio(final.resposta_foto))) {
        valores.respondido_em = new Date().toISOString(); final.respondido_em = valores.respondido_em;
        valores.respondido_por = usuario.nome; final.respondido_por = usuario.nome;
      }
    },
  },
});
