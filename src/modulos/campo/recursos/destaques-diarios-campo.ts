import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, veEquipa } from '../regras.js';
import { errosDestaque, lancamentosDoDestaque, pontosDoDestaque } from '../destaque-diario.ts';

/**
 * Destaque do dia (réplica de DestaqueDiarioCampo/destaqueDiarioCampo): só a supervisão destaca, uma promotora e uma loja por dia e empresa
 * (único por dia + tipo). PROMOTORA exige a pessoa (nunca quem destaca), LOJA exige o nome da loja, o motivo é obrigatório; os pontos vêm
 * do pedido (10 por omissão). Dia, hora e quem destacou são do servidor; a origem é sempre MANUAL (a automática é do agendador).
 * Trocar o destaque do dia = corrigir o registo (a pessoa, a loja, o motivo, os pontos e a foto); o tipo e o dia não mudam.
 */
export const destaquesDiariosCampo = definirRecurso({
  nome: 'destaques_diarios_campo',
  rotulo: 'Destaques do dia',
  singular: 'Destaque do dia',
  icone: 'lista',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: '-dia',
  descricao: 'A melhor promotora e a melhor loja de cada dia, com o motivo.',
  campos: [
    { nome: 'dia', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('PROMOTORA', 'Promotora', 'azul'), op('LOJA', 'Loja', 'verde')], padrao: 'PROMOTORA', lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Destacado', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', obrigatorio: true, max: 500 },
    { nome: 'pontos', rotulo: 'Pontos', tipo: 'numero', padrao: 10, lista: true },
    { nome: 'foto_uri', rotulo: 'Foto', tipo: 'texto', max: 500 },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('MANUAL', 'Manual', 'roxo'), op('AUTO', 'Automático', 'azul')], padrao: 'MANUAL', somenteLeitura: true },
    { nome: 'criado_por_nome', rotulo: 'Destacado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['dia', 'tipo']],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode, falhar } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (!veEquipa(pode)) { falhar(403, 'Só a supervisão escolhe o destaque do dia.'); return; }
      if (atual && (final.tipo !== atual.tipo || final.dia !== atual.dia)) { erros.tipo = 'O dia e o tipo de um destaque não se mudam.'; return; }
      if (!atual) {
        if (vazio(final.dia)) fixar('dia', dataDeLuanda());
        if (vazio(final.tipo)) fixar('tipo', 'PROMOTORA');
      }
      const tipo = String(final.tipo);
      Object.assign(erros, errosDestaque({ tipo, motivo: String(final.motivo ?? ''), pessoaId: String(final.colaborador_id ?? ''), lojaNome: String(final.loja_nome ?? ''), quemDestacaId: usuario.colaborador_id ? String(usuario.colaborador_id) : null }));
      if (Object.keys(erros).length) return;
      if (tipo === 'LOJA') { fixar('colaborador_id', null); fixar('pessoa_nome', String(final.loja_nome).trim()); }
      else {
        let pessoa;
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { erros.colaborador_id = 'Pessoa inexistente.'; return; }
        fixar('pessoa_nome', String(pessoa.nome ?? ''));
      }
      if (vazio(final.acao_id)) fixar('acao_nome', null);
      else {
        let acao;
        try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
        fixar('acao_nome', String(acao.nome ?? ''));
      }
      fixar('motivo', String(final.motivo).trim()); fixar('pontos', pontosDoDestaque(final.pontos));
      fixar('origem', 'MANUAL'); fixar('criado_por_nome', String(usuario.nome ?? '')); fixar('data_hora', new Date().toISOString());
    },
    // Os pontos do destaque da promotora entram no ranking como evento (idempotente por destaque). A loja não tem pessoa, logo não pontua.
    // Ao corrigir o destaque (outra pessoa ou outros pontos) acerta-se por acréscimo: estorno a quem já não o tem e evento à nova pessoa (#452).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar' && acao !== 'editar') return;
      const existentes = servicos.store.todos('eventos_performance_campo')
        .filter((e) => e.origem_id === String(registro.id) && e.empresa_id === registro.empresa_id && (e.tipo === 'DESTAQUE_DIA' || e.tipo === 'ESTORNO_DESTAQUE_DIA'))
        .map((e) => ({ colaborador_id: String(e.colaborador_id), pontos: Number(e.pontos ?? 0) }));
      const pontos = Number(registro.pontos ?? 0);
      const desejado = registro.tipo === 'PROMOTORA' && !vazio(registro.colaborador_id) && pontos > 0 ? { colaborador_id: String(registro.colaborador_id), pontos } : null;
      for (const l of lancamentosDoDestaque(String(registro.id), desejado, existentes)) {
        try {
          servicos.registros.criar(usuario, 'eventos_performance_campo', { tipo: l.tipo, pontos: l.pontos, motivo: String(registro.motivo ?? ''), chave_idempotencia: l.chave }, {
            porServico: true,
            definir: { colaborador_id: l.colaborador_id, acao_id: registro.acao_id ?? null, origem_id: String(registro.id) },
          });
        } catch { /* o ranking é auxiliar: nunca impede o destaque */ }
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um destaque do dia não se arquiva; corrija-o.'); },
  },
});
