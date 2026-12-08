import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { DECLARACAO_ORDEM, erroConclusaoOrdem, falhaAcessoVis } from '../visibilidade.ts';

const TIPOS = [op('APLICAR', 'Aplicar', 'azul'), op('SUBSTITUIR', 'Substituir', 'amarelo'), op('REPARAR', 'Reparar', 'vermelho'), op('REMOVER', 'Remover', 'cinza'), op('MEDIR', 'Medir', 'roxo')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('FEITA', 'Feita', 'verde'), op('NAO_FEITA', 'Não feita', 'vermelho')];
const SO_SERVIDOR = ['concluido_em', 'confirmado_por_id', 'confirmado_em', 'confirmacao_declaracao'];
const DA_CONCLUSAO = ['motivo', 'observacao_conclusao', 'foto_evidencia', 'visita_id', 'confirmado_conclusao'];

/**
 * Ordem de trabalho da Visibilidade PDV (réplica de Vis_Ordem e visConcluirOrdem): a gestão cria e acompanha; só o responsável
 * atribuído conclui (FEITA/NAO_FEITA), com visita aberta sua, confirmação explícita, motivo se não feita e descrição ou foto se feita;
 * a conclusão é única e quem/quando/declaração vêm do servidor.
 */
export const visOrdens = definirRecurso({
  nome: 'vis_ordens',
  rotulo: 'Ordens de visibilidade',
  singular: 'Ordem de visibilidade',
  icone: 'visita',
  campoTitulo: 'tipo_trabalho',
  ordemPadrao: '-prazo',
  descricao: 'Trabalhos de merchandising pedidos para uma loja (aplicar, substituir, reparar, remover, medir) e a sua conclusão com evidência.',
  campos: [
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'tipo_trabalho', rotulo: 'Tipo de trabalho', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'material', rotulo: 'Material', tipo: 'texto', max: 200, lista: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0 },
    { nome: 'foto_referencia', rotulo: 'Foto de referência', tipo: 'imagem' },
    { nome: 'responsavel_id', rotulo: 'Responsável', tipo: 'ref', ref: 'usuarios', lista: true, filtro: true },
    { nome: 'prazo', rotulo: 'Prazo', tipo: 'data', lista: true, filtro: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'motivo', rotulo: 'Motivo (não feita)', tipo: 'texto', max: 300 },
    { nome: 'observacao_conclusao', rotulo: 'Observação de conclusão', tipo: 'textoLongo' },
    { nome: 'foto_evidencia', rotulo: 'Foto de evidência', tipo: 'imagem' },
    { nome: 'visita_id', rotulo: 'Visita que concluiu', tipo: 'ref', ref: 'vis_visitas' },
    { nome: 'confirmado_conclusao', rotulo: 'Confirmou as informações', tipo: 'booleano', padrao: false },
    { nome: 'concluido_em', rotulo: 'Concluído em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'confirmado_por_id', rotulo: 'Confirmado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'confirmado_em', rotulo: 'Confirmado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'confirmacao_declaracao', rotulo: 'Declaração', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  escopo: (registro, { usuario, pode }) => veEquipa(pode) || registro.responsavel_id === usuario.id,
  pendencias: [{ chave: 'por_concluir', rotulo: 'Por concluir', teste: (r) => r.estado === 'PENDENTE' }],
  distribuicoes: [{ titulo: 'Ordens por estado', campo: 'estado' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos, pode } = ctx;
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      const limparConclusao = () => { for (const k of [...SO_SERVIDOR, ...DA_CONCLUSAO]) pondo(k, k === 'confirmado_conclusao' ? false : null); };

      if (!atual) {
        // Só a gestão cria; nasce PENDENTE e sem nada de conclusão.
        pondo('estado', 'PENDENTE'); limparConclusao();
        return;
      }
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, atual[k] as Valor);
      if (atual.estado !== 'PENDENTE') { erros.estado = 'Ordem já concluída.'; return; }
      const concluir = final.estado === 'FEITA' || final.estado === 'NAO_FEITA';
      if (!concluir) {
        // Continua pendente: a gestão acompanha e corrige os dados do pedido; quem executa só conclui.
        if (!veEquipa(pode)) { erros.estado = 'Indique FEITA ou NAO_FEITA para concluir a ordem.'; return; }
        pondo('estado', 'PENDENTE');
        for (const k of DA_CONCLUSAO) pondo(k, k === 'confirmado_conclusao' ? false : (atual[k] ?? null) as Valor);
        return;
      }
      const falhaDados = erroConclusaoOrdem({ estado: final.estado, motivo: final.motivo, observacao: final.observacao_conclusao, confirmado: final.confirmado_conclusao, temFoto: !vazio(final.foto_evidencia) });
      if (falhaDados) { erros[falhaDados.campo] = falhaDados.mensagem; return; }
      const empresa = String(atual.empresa_id ?? usuario.empresa_id ?? '');
      const falha = falhaAcessoVis(
        servicos.store.todos('vis_config_empresa').filter((r) => !r.arquivado && r.empresa_id === empresa),
        servicos.store.todos('vis_membros').filter((r) => !r.arquivado && r.empresa_id === empresa && r.usuario_id === usuario.id && r.ativo === true),
      );
      if (falha === 'modulo') { erros.estado = 'Módulo não ativo.'; return; }
      if (falha === 'permissao') { erros.estado = 'Sem permissão.'; return; }
      if (atual.responsavel_id !== usuario.id) { erros.estado = 'Não podes concluir uma ordem atribuída a outro profissional.'; return; }
      // A visita tem de ser do próprio, da mesma empresa e continuar aberta (sem check-out).
      let visita: Record<string, unknown> | null = null; // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      try { visita = servicos.registros.obterNoEscopo(usuario, 'vis_visitas', String(final.visita_id)) as Record<string, unknown>; } catch { /* abaixo */ } // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      if (!visita || visita.empresa_id !== empresa || !usuario.colaborador_id || visita.colaborador_id !== usuario.colaborador_id) { erros.visita_id = 'Visita não encontrada.'; return; }
      if (!vazio(visita.checkout_em)) { erros.visita_id = 'Visita já encerrada (check-out feito).'; return; }
      const agora = new Date().toISOString();
      pondo('motivo', final.estado === 'NAO_FEITA' ? String(final.motivo).trim() : null);
      pondo('concluido_em', agora); pondo('confirmado_por_id', usuario.id); pondo('confirmado_em', agora); pondo('confirmacao_declaracao', DECLARACAO_ORDEM);
    },
  },
});
