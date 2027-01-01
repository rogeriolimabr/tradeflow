import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda } from '../regras.js';
import { diaDaSemana, errosPesquisa, perguntasDoDia } from '../pesquisa-semanal.ts';

/**
 * Pesquisa semanal (réplica de PesquisaSemanalCampo do Base44): uma por empresa e semana, com título, datas e pontos por resposta.
 * A ação «Semear perguntas» copia para a pesquisa, uma só vez, as perguntas do banco do dia de hoje (`perguntasDoDia`). Só a gestão escreve; as pessoas do campo só leem. A semana não muda depois de criada; não se arquiva (desativa-se).
 */
export const pesquisasSemanaisCampo = definirRecurso({
  nome: 'pesquisas_semanais_campo',
  rotulo: 'Pesquisas semanais',
  singular: 'Pesquisa semanal',
  icone: 'lista',
  campoTitulo: 'titulo',
  ordemPadrao: '-semana',
  descricao: 'Pesquisa semanal por função: título, datas e pontos por resposta.',
  campos: [
    { nome: 'semana', rotulo: 'Semana', tipo: 'texto', max: 20, obrigatorio: true, lista: true, busca: true, filtro: true, ajuda: 'Ex.: 2026-W50.' },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'subtitulo', rotulo: 'Subtítulo', tipo: 'texto', max: 300 },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data', lista: true },
    { nome: 'pontos_por_acerto', rotulo: 'Pontos por resposta obrigatória', tipo: 'numero', min: 0, padrao: 2 },
    { nome: 'ativo', rotulo: 'Ativa', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  unicos: [['semana']],
  acoes: [{
    chave: 'semear', rotulo: 'Semear perguntas do banco', icone: 'acao', permissao: 'editar', visivel: (r) => r.ativo !== false,
    executar: ({ registro, usuario, servicos, falhar }) => {
      const ja = servicos.store.todos('perguntas_pesquisa_semanal').some((r) => !r.arquivado && r.empresa_id === registro.empresa_id && r.pesquisa_id === registro.id);
      if (ja) { falhar(409, 'Esta pesquisa já tem perguntas.'); return; }
      const banco = servicos.store.todos('banco_perguntas_pesquisa').filter((r) => !r.arquivado && r.empresa_id === registro.empresa_id);
      const escolhidas = perguntasDoDia(banco, diaDaSemana(dataDeLuanda()));
      if (!escolhidas.length) { falhar(422, 'O banco não tem perguntas para hoje.'); return; }
      const txt = (v: unknown) => (vazio(v) ? null : String(v)); // tipo-unknown: valor do armazém genérico
      escolhidas.forEach((q, i) => servicos.registros.criar(usuario, 'perguntas_pesquisa_semanal', {
        empresa_id: registro.empresa_id, pesquisa_id: String(registro.id), ordem: i + 1, tipo: txt(q.tipo) ?? 'DIA', tema: txt(q.tema), enunciado: txt(q.enunciado), funcao_alvo: txt(q.funcao_alvo),
        bloco: Number(q.bloco ?? 1) || 1, versao_pergunta: 'atual', tipo_resposta: txt(q.tipo_resposta) ?? 'TEXTO', opcoes: txt(q.opcoes),
      }));
      return registro;
    },
  }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, final, erros } = ctx;
      if (atual && 'semana' in ctx.valores && ctx.valores.semana !== atual.semana) { erros.semana = 'A semana não se altera depois de criada.'; return; }
      const num = (k: string) => (vazio(final[k]) ? null : Number(final[k]));
      Object.assign(erros, errosPesquisa({
        semana: vazio(final.semana) ? null : String(final.semana), titulo: vazio(final.titulo) ? null : String(final.titulo),
        inicio: vazio(final.data_inicio) ? null : String(final.data_inicio), fim: vazio(final.data_fim) ? null : String(final.data_fim), pontos: num('pontos_por_acerto'),
      }));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pesquisa não se arquiva: desativa-se.'); },
  },
});
