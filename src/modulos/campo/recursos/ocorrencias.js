import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { TIPO_OCORRENCIA, PRIORIDADE, STATUS_OCORRENCIA, STATUS_DO_PROMOTOR, STATUS_FECHADOS } from '../opcoes.js';
import { veEquipa } from '../regras.js';
import { slaConfigurado, statusPrazo, responsavelAutomatico, evidenciaEmFalta } from '../prazos.ts';

/** Problemas encontrados nas lojas, com responsável, prazo, evidência e validação do supervisor. */
export const ocorrencias = definirRecurso({
  nome: 'ocorrencias',
  rotulo: 'Ocorrências',
  singular: 'Ocorrência',
  icone: 'alerta',
  campoTitulo: 'titulo',
  ordemPadrao: '-data_ocorrencia',
  descricao: 'Rupturas e validades geram ocorrências sozinhas a partir do levantamento. Repetições somam no contador.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_OCORRENCIA, obrigatorio: true, lista: true, filtro: true },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: PRIORIDADE, padrao: 'MEDIA', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_OCORRENCIA, padrao: 'ABERTA', lista: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'produto_id', rotulo: 'Produto', tipo: 'ref', ref: 'produtos', filtro: true },
    { nome: 'produto_descricao', rotulo: 'Produto (texto)', tipo: 'texto', max: 200, busca: true },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'dataHora', lista: true },
    { nome: 'status_prazo', rotulo: 'Estado do prazo', tipo: 'enum', opcoes: [{ valor: 'NO_PRAZO', rotulo: 'No prazo', cor: 'verde' }, { valor: 'PROXIMO_VENCIMENTO', rotulo: 'Perto de vencer', cor: 'amarelo' }, { valor: 'VENCIDO', rotulo: 'Vencido', cor: 'vermelho' }], somenteLeitura: true, lista: true, filtro: true },
    { nome: 'contador', rotulo: 'Vezes reportada', tipo: 'inteiro', somenteLeitura: true, lista: true },
    { nome: 'data_ocorrencia', rotulo: 'Reportada em', tipo: 'data', lista: true, filtro: true },
    { nome: 'ultima_em', rotulo: 'Última vez reportada', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo' },
    { nome: 'foto', rotulo: 'Foto', tipo: 'imagem' },
    { nome: 'colaborador_id', rotulo: 'Reportada por', tipo: 'ref', ref: 'colaboradores', filtro: true, secao: 'Origem' },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'visitas', secao: 'Origem' },
    { nome: 'levantamento_id', rotulo: 'Levantamento', tipo: 'ref', ref: 'levantamentos', somenteLeitura: true, secao: 'Origem' },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [{ valor: 'CAMPO', rotulo: 'Campo', cor: 'azul' }, { valor: 'SISTEMA', rotulo: 'Automática', cor: 'cinza' }], somenteLeitura: true, filtro: true, secao: 'Origem' },
    { nome: 'evidencia', rotulo: 'Evidência da resolução', tipo: 'imagem', secao: 'Resolução' },
    { nome: 'evidencia_descricao', rotulo: 'O que foi feito', tipo: 'textoLongo', secao: 'Resolução' },
    { nome: 'evidencia_stock', rotulo: 'Stock atualizado', tipo: 'inteiro', min: 0, secao: 'Resolução' },
    { nome: 'evidencia_quantidade', rotulo: 'Quantidade tratada', tipo: 'inteiro', min: 0, secao: 'Resolução' },
    { nome: 'comentario_gestor', rotulo: 'Comentário do supervisor', tipo: 'textoLongo', secao: 'Resolução' },
    { nome: 'concluida_em', rotulo: 'Encerrada em', tipo: 'dataHora', somenteLeitura: true, secao: 'Resolução' },
    { nome: 'validada_por', rotulo: 'Validada por', tipo: 'texto', max: 64, somenteLeitura: true, secao: 'Resolução' },
    { nome: 'validada_em', rotulo: 'Validada em', tipo: 'dataHora', somenteLeitura: true, secao: 'Resolução' },
    { nome: 'duplicado_de', rotulo: 'Duplicada de', tipo: 'ref', ref: 'ocorrencias', somenteLeitura: true, secao: 'Resolução' },
    { nome: 'historico', rotulo: 'Histórico de ações (JSON)', tipo: 'textoLongo', somenteLeitura: true, oculto: true, max: 30000 },
    { nome: 'client_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 64, oculto: true },
  ],
  unicos: [['client_id']],
  // O promotor vê o que reportou e o que lhe foi atribuído; supervisor, gestor e cliente veem tudo.
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.colaborador_id && [r.colaborador_id, r.responsavel_id].includes(usuario.colaborador_id)),
  validar(r) {
    if (['EVIDENCIA_ENVIADA', 'EM_VALIDACAO'].includes(String(r.status))) {
      // Evidência exigida pelo tipo (foto, descrição, stock atualizado, quantidade), como no Base44.
      const falta = evidenciaEmFalta(r.tipo, { foto: r.evidencia, descricao: r.evidencia_descricao, stock: r.evidencia_stock, quantidade: r.evidencia_quantidade });
      const campos = { FOTO: 'evidencia', DESCRICAO_ACAO: 'evidencia_descricao', STOCK_ATUALIZADO: 'evidencia_stock', QUANTIDADE: 'evidencia_quantidade' };
      const erros = {};
      for (const [item, msg] of Object.entries(falta)) erros[campos[item]] = msg;
      if (Object.keys(erros).length) return erros;
    }
    if (r.status === 'CORRECAO_SOLICITADA' && vazio(r.comentario_gestor)) return { comentario_gestor: 'Diga que correção é necessária.' };
    if (r.status === 'ATRIBUIDA' && vazio(r.responsavel_id)) return { responsavel_id: 'Escolha o responsável.' };
    return {};
  },
  pendencias: [
    { chave: 'em_aberto', rotulo: 'Em aberto', teste: (r) => !STATUS_FECHADOS.includes(r.status) },
    { chave: 'atrasada', rotulo: 'Prazo vencido', teste: (r) => !STATUS_FECHADOS.includes(r.status) && !!r.prazo && r.prazo < new Date().toISOString() },
    { chave: 'sem_responsavel', rotulo: 'Sem responsável', teste: (r) => !STATUS_FECHADOS.includes(r.status) && vazio(r.responsavel_id) },
    { chave: 'por_validar', rotulo: 'Por validar', teste: (r) => ['EVIDENCIA_ENVIADA', 'EM_VALIDACAO'].includes(r.status) },
  ],
  distribuicoes: [{ titulo: 'Ocorrências por situação', campo: 'status' }, { titulo: 'Abertas por tipo', campo: 'tipo', filtro: (r) => !STATUS_FECHADOS.includes(r.status) }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode, definir, servicos }) {
      if (!atual) {
        if (!definir?.origem) valores.origem = 'CAMPO';
        if (vazio(final.data_ocorrencia)) valores.data_ocorrencia = new Date().toISOString().slice(0, 10);
        if (!veEquipa(pode) && usuario.colaborador_id) valores.colaborador_id = usuario.colaborador_id;
        if (!veEquipa(pode) || vazio(final.status)) { valores.status = 'ABERTA'; final.status = 'ABERTA'; }
      }
      // Prazo e responsável: o promotor não os escolhe nem os muda; sem prazo, o servidor aplica o SLA da prioridade.
      // Validação: quem validou e quando vêm da sessão; ninguém os escolhe.
      if (!atual || !('status' in valores) || valores.status !== 'ENCERRADA') { delete valores.validada_por; delete valores.validada_em; }
      if (!veEquipa(pode)) {
        if (atual && 'prazo' in valores && valores.prazo !== atual.prazo) erros.prazo = 'Só o supervisor muda o prazo.';
        if (atual && 'responsavel_id' in valores && valores.responsavel_id !== atual.responsavel_id) erros.responsavel_id = 'Só o supervisor atribui o responsável.';
        if (!atual) { delete valores.prazo; delete valores.responsavel_id; final.prazo = null; final.responsavel_id = null; }
      }
      // Histórico de ações: só o servidor escreve (quem, quando, de que estado para qual).
      const juntar = (acao, detalhe) => {
        let lista = [];
        try { lista = JSON.parse(String(atual?.historico ?? '[]')); } catch { lista = []; }
        if (!Array.isArray(lista)) lista = [];
        lista.push({ acao, detalhe, por: usuario.id, em: new Date().toISOString() });
        const texto = JSON.stringify(lista.slice(-50));
        valores.historico = texto; final.historico = texto;
      };
      if (!atual) juntar('CRIADA', String(final.status ?? 'ABERTA'));
      else if ('status' in valores && valores.status !== atual.status) juntar('ESTADO', `${atual.status} → ${valores.status}`);
      else { valores.historico = String(atual.historico ?? '[]'); final.historico = valores.historico; }
      const agora = new Date();
      const store = servicos.store;
      const loja = vazio(final.loja_id) ? null : store.obter('lojas', String(final.loja_id));
      const empresaId = loja?.empresa_id ?? usuario.empresa_id ?? null;
      if (!atual && vazio(final.prazo)) {
        const horas = slaConfigurado(store.todos('sla_config'), { entidade: 'OCORRENCIA', empresaId, tipo: final.tipo, prioridade: final.prioridade });
        valores.prazo = new Date(agora.getTime() + horas * 3600000).toISOString(); final.prazo = valores.prazo;
      }
      // Responsável automático: supervisor da loja, senão o supervisor direto de quem reportou (só se ninguém foi indicado).
      if (!atual && vazio(final.responsavel_id)) {
        const reportou = vazio(final.colaborador_id) ? null : store.obter('colaboradores', String(final.colaborador_id));
        const auto = responsavelAutomatico(loja, reportou, store.todos('colaboradores').filter((c) => c.empresa_id === empresaId));
        if (auto) { valores.responsavel_id = auto; final.responsavel_id = auto; }
      }
      // Estado do prazo: só do servidor; ocorrência fechada deixa de ter estado.
      const sp = STATUS_FECHADOS.includes(String(final.status)) ? null : statusPrazo(final.prazo, agora);
      valores.status_prazo = sp; final.status_prazo = sp;
      if (atual && 'status' in valores && atual.status !== valores.status) {
        if (!veEquipa(pode) && !STATUS_DO_PROMOTOR.includes(valores.status)) erros.status = 'Só o supervisor atribui, valida ou encerra.';
        if (atual && STATUS_FECHADOS.includes(atual.status) && !veEquipa(pode)) erros.status = 'Ocorrência fechada.';
        if (valores.status === 'ENCERRADA') { valores.concluida_em = new Date().toISOString(); valores.validada_por = usuario.id; valores.validada_em = valores.concluida_em; }
        if (valores.status === 'DUPLICADA') erros.status = 'Duplicadas são marcadas pelo sistema.';
      }
      if (valores.status === 'ATRIBUIDA' || (!atual && !vazio(final.responsavel_id) && (final.status ?? 'ABERTA') === 'ABERTA')) {
        if (!vazio(final.responsavel_id)) valores.status = 'ATRIBUIDA';
      }
    },
  },
});
