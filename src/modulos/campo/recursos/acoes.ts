import { erroHorarioAcao } from '../horario-dia.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { lerLojasDoDia } from './roteiros-diarios.ts';
import { gerarEscala } from '../escalas.ts';
import { calcularRoi, lerKpis, totaisDespesas, validarAcao } from '../acoes.ts';

/**
 * Ações de campo (réplica de Acao do Base44): campanha com período, estado, orçamento e ROI.
 * ROI é sempre calculado aqui. Só a gestão e a supervisão gravam; promotor e cliente só leem.
 */
export const acoes = definirRecurso({
  nome: 'acoes_campo',
  rotulo: 'Ações',
  singular: 'Ação',
  icone: 'campanha',
  campoTitulo: 'nome',
  ordemPadrao: '-data_inicio',
  descricao: 'Ações promocionais, de trade e sazonais com período, orçamento e resultado.',
  campos: [
    { nome: 'nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('promocional', 'Promocional', 'roxo'), op('trade', 'Trade', 'azul'), op('sazonal', 'Sazonal', 'amarelo'), op('custom', 'Personalizada', 'cinza')], padrao: 'trade', obrigatorio: true, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('rascunho', 'Rascunho', 'cinza'), op('planeamento', 'Planeamento', 'azul'), op('ativa', 'Ativa', 'verde'), op('concluida', 'Concluída', 'roxo'), op('cancelada', 'Cancelada', 'vermelho')], padrao: 'rascunho', lista: true, filtro: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: [op('ALTA', 'Alta', 'vermelho'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')], padrao: 'MEDIA', filtro: true },
    { nome: 'data_inicio', rotulo: 'Início', tipo: 'data', lista: true, filtro: true },
    { nome: 'data_fim', rotulo: 'Fim', tipo: 'data', lista: true },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'lojas_ids', rotulo: 'Lojas da ação', tipo: 'textoLongo', padrao: '[]', ajuda: 'Lista de lojas ativas da empresa abrangidas pela ação.' },
    { nome: 'kpis', rotulo: 'KPIs', tipo: 'textoLongo', padrao: '[]', ajuda: 'Lista de indicadores: nome, meta, atual e unidade (até 30).' },
    { nome: 'horario_inicio', rotulo: 'Início do expediente', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'horario_fim', rotulo: 'Fim do expediente', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'checkin_inicio', rotulo: 'Janela de check-in (de)', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'checkin_fim', rotulo: 'Janela de check-in (até)', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'checkout_inicio', rotulo: 'Janela de check-out (de)', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'checkout_fim', rotulo: 'Janela de check-out (até)', tipo: 'texto', max: 5, ajuda: 'HH:MM.' },
    { nome: 'exige_validade_lacteos', rotulo: 'Validade dos lácteos obrigatória', tipo: 'booleano', padrao: false, ajuda: 'Ao fechar a visita à loja, os produtos lácteos têm de ter validade.' },
    { nome: 'pesquisa_consumidor_obrigatoria', rotulo: 'Feedback do consumidor obrigatório', tipo: 'booleano', padrao: false, ajuda: 'Conta como passo obrigatório: se faltar ao fechar a visita da véspera, fica nas pendências.' },
    { nome: 'pesquisa_consumidor_exige_idade', rotulo: 'Pesquisa do consumidor exige idade', tipo: 'booleano', padrao: false },
    { nome: 'pesquisa_consumidor_exige_genero', rotulo: 'Pesquisa do consumidor exige género', tipo: 'booleano', padrao: false },
    { nome: 'permitir_fora_horario', rotulo: 'Permitir check-in fora do horário', tipo: 'booleano', padrao: false },
    { nome: 'exige_aprovacao_presenca', rotulo: 'Presença exige aprovação', tipo: 'booleano', padrao: false, ajuda: 'O check-out fica pendente até a supervisão aprovar ou contestar.' },
    { nome: 'pontuacao_ativa', rotulo: 'Pontuação ativa', tipo: 'booleano', padrao: true, ajuda: 'Desligada, os passos do roteiro não dão pontos nem bónus nesta ação.' },
    { nome: 'horarios_por_dia', rotulo: 'Horário por dia da semana', tipo: 'textoLongo', padrao: '[]', ajuda: 'Lista de janelas por dia ISO (1 = segunda … 7 = domingo); dia sem linha = sem ação. Vazia: vale o horário único.' },
    { nome: 'objetivo', rotulo: 'Objetivo', tipo: 'texto', max: 1000 },
    { nome: 'resultados_esperados', rotulo: 'Resultados esperados', tipo: 'texto', max: 1000 },
    { nome: 'orcamento_total', rotulo: 'Orçamento (Kz)', tipo: 'inteiro', min: 0, padrao: 0, lista: true, somenteLeitura: true, ajuda: 'Calculado: soma do valor planeado das despesas.' },
    { nome: 'custo_real_total', rotulo: 'Custo real (Kz)', tipo: 'inteiro', min: 0, padrao: 0, somenteLeitura: true, ajuda: 'Calculado: soma do valor realizado das despesas.' },
    { nome: 'receita_gerada', rotulo: 'Receita gerada (Kz)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'roi', rotulo: 'ROI (%)', tipo: 'numero', somenteLeitura: true, lista: true, ajuda: 'Calculado: (receita − custo) / custo × 100.' },
    { nome: 'meta_cobertura', rotulo: 'Meta de cobertura (%)', tipo: 'numero', min: 0, max: 100, padrao: 0 },
    { nome: 'percentagem_execucao', rotulo: '% de execução', tipo: 'numero', min: 0, max: 100, padrao: 0 },
  ],
  validar: (r) => { const e = validarAcao(r); const h = erroHorarioAcao(r); return h ? { ...e, horario_inicio: h } : e; },
  distribuicoes: [{ titulo: 'Ações por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      // Lojas da ação: só lojas existentes e ativas da empresa, sem repetidos (a venda deriva a ação por elas).
      if (!atual || 'lojas_ids' in valores) {
        const lojas = lerLojasDoDia(final.lojas_ids);
        if (lojas === null) erros.lojas_ids = 'Lista de lojas inválida.';
        else {
          for (const id of lojas) {
            let l;
            try { l = servicos.registros.obterNoEscopo(usuario, 'lojas', id); } catch { l = null; }
            if (!l) { erros.lojas_ids = 'Há uma loja inexistente ou de outra empresa na ação.'; break; }
            if (l.status !== 'ATIVA') { erros.lojas_ids = 'Há uma loja inativa na ação.'; break; }
          }
          valores.lojas_ids = JSON.stringify(lojas); final.lojas_ids = valores.lojas_ids;
        }
      }
      // KPIs: lista validada (nome obrigatório, meta e atual ≥ 0), guardada normalizada.
      if (!atual || 'kpis' in valores) {
        const r = lerKpis(final.kpis);
        if ('erro' in r) erros.kpis = r.erro;
        else { valores.kpis = JSON.stringify(r.kpis); final.kpis = valores.kpis; }
      }
      // Orçamento e custo real vêm só das despesas (o Base44 não os aceita do formulário).
      const t = atual ? totaisDespesas(servicos.store.todos('despesas_acao').filter((d) => d.acao_id === atual.id && !d.arquivado)) : { orcamento_total: 0, custo_real_total: 0 };
      Object.assign(valores, t); Object.assign(final, t);
      const roi = calcularRoi(Number(final.receita_gerada ?? 0), Number(final.custo_real_total ?? 0));
      valores.roi = roi; final.roi = roi;
    },
  },
  acoes: [
    // Réplica de gerarEscalaAcao: só a gestão; promotoras ativas com ponto principal × dias de trabalho; idempotente.
    // Folgas coletivas da empresa: recurso folgas_empresa (dias da semana ativos); a escala salta esses dias.
    { chave: 'gerar_escala', rotulo: 'Gerar escala', icone: 'calendario', permissao: 'arquivar',
      executar: ({ registro, usuario, servicos, falhar }) => {
        const alocacoes = servicos.store.todos('alocacoes_acao').filter((r) => !r.arquivado && r.empresa_id === registro.empresa_id);
        const existentes = servicos.store.todos('escalas_acao').filter((r) => !r.arquivado && r.acao_id === registro.id);
        const folgas = servicos.store.todos('folgas_empresa').filter((f) => !f.arquivado && f.ativo !== false && f.ativo !== 0 && f.empresa_id === registro.empresa_id).map((f) => String(f.dia));
        const r = gerarEscala({ id: String(registro.id), data_inicio: registro.data_inicio, data_fim: registro.data_fim }, alocacoes, existentes, folgas);
        if ('erro' in r) return falhar(400, r.erro);
        for (const e of r.novas) servicos.registros.criar(usuario, 'escalas_acao', { ...e, status: 'PLANEADA' });
        return { criados: r.novas.length, dias_no_periodo: r.diasPeriodo, dias_folga: r.diasFolga, dias_trabalho: r.diasTrabalho, idempotente: r.novas.length === 0 };
      } },
  ],
});
