import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { ESTADOS_ALERTA_ABERTO } from '../ruptura.ts';

const ABERTOS: readonly string[] = ESTADOS_ALERTA_ABERTO;

/**
 * Alerta operacional (réplica de AlertaOlive): nasce sempre NOVO; o estado só muda pelas ações
 * (ler, tratar, resolver) e quem tratou fica carimbado pelo servidor. Não há dois alertas abertos
 * (NOVO/LIDO) do mesmo tipo para a mesma entidade (a regra de verificarRuptura). Não se arquiva.
 */
export const kubukaAlertas = definirRecurso({
  nome: 'kubuka_alertas',
  rotulo: 'Alertas',
  singular: 'Alerta',
  icone: 'alerta',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Avisos de ruptura de stock e de mercadoria em quarentena. O estado só muda pelas ações.',
  campos: [
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('RUPTURA_STOCK', 'Ruptura de stock', 'vermelho'), op('QUARENTENA_PENDENTE', 'Quarentena pendente', 'amarelo'), op('OUTRO', 'Outro', 'cinza')], obrigatorio: true, lista: true, filtro: true },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 1000 },
    { nome: 'gravidade', rotulo: 'Gravidade', tipo: 'enum', opcoes: [op('BAIXA', 'Baixa', 'cinza'), op('MEDIA', 'Média', 'amarelo'), op('ALTA', 'Alta', 'vermelho')], padrao: 'MEDIA', lista: true, filtro: true },
    { nome: 'entidade', rotulo: 'Entidade', tipo: 'texto', max: 40 },
    { nome: 'entidade_id', rotulo: 'Identificador da entidade', tipo: 'texto', max: 80 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('NOVO', 'Novo', 'vermelho'), op('LIDO', 'Lido', 'amarelo'), op('TRATADO', 'Tratado', 'azul'), op('RESOLVIDO', 'Resolvido', 'verde')], somenteLeitura: true, padrao: 'NOVO', lista: true, filtro: true },
    { nome: 'tratado_por', rotulo: 'Tratado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'tratado_em', rotulo: 'Tratado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  distribuicoes: [{ titulo: 'Alertas por estado', campo: 'status' }],
  pendencias: [{ chave: 'abertos', rotulo: 'Alertas abertos', teste: (r) => ABERTOS.includes(String(r.status)) }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, usuario }) {
      if (atual) {
        for (const k of ['tipo', 'entidade', 'entidade_id'] as const) {
          if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) erros[k] = 'O alerta não muda de tipo nem de entidade.';
        }
        return;
      }
      valores.status = 'NOVO'; final.status = 'NOVO';
      for (const k of ['tratado_por', 'tratado_em']) { valores[k] = null; final[k] = null; }
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      if (final.entidade_id && servicos.store.todos('kubuka_alertas').some((a) => a.empresa_id === empresa && !a.arquivado && a.tipo === final.tipo && a.entidade_id === final.entidade_id && ABERTOS.includes(String(a.status)))) {
        erros.entidade_id = 'Já existe um alerta aberto deste tipo para esta entidade.';
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um alerta não se arquiva: resolve-se.'); },
  },
  acoes: [
    { chave: 'ler', rotulo: 'Marcar como lido', icone: 'acao', permissao: 'editar', visivel: (r) => r.status === 'NOVO',
      executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'kubuka_alertas', String(registro.id), {}, { porServico: true, definir: { status: 'LIDO' } }) },
    { chave: 'tratar', rotulo: 'Marcar como tratado', icone: 'acao', permissao: 'editar', visivel: (r) => ABERTOS.includes(String(r.status)),
      executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'kubuka_alertas', String(registro.id), {}, { porServico: true, definir: { status: 'TRATADO', tratado_por: usuario.id, tratado_em: new Date().toISOString() } }) },
    { chave: 'resolver', rotulo: 'Marcar como resolvido', icone: 'acao', permissao: 'editar', visivel: (r) => r.status !== 'RESOLVIDO',
      executar: ({ registro, usuario, servicos }) => servicos.registros.atualizar(usuario, 'kubuka_alertas', String(registro.id), {}, { porServico: true, definir: { status: 'RESOLVIDO', tratado_por: usuario.id, tratado_em: new Date().toISOString() } }) },
  ],
});
