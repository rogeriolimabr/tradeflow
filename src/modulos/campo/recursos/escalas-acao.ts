import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

const ESTADOS = [op('PLANEADA', 'Planeada', 'azul'), op('CONFIRMADA', 'Confirmada', 'verde'), op('SUBSTITUIDA', 'Substituída', 'amarelo'), op('CANCELADA', 'Cancelada', 'cinza')];
const SO_SERVIDOR = ['pessoa_nome', 'pessoa_tipo'];

/**
 * Escala das ações (réplica de EscalaAcao): um dia de trabalho de uma pessoa numa ação, com ponto e horário. Normalmente gerada
 * pela ação `gerar_escala` da ação de campo. Só a gestão grava; uma escala por pessoa e dia na ação; substituir exige substituto
 * (outra pessoa ativa) e motivo; o nome vem do colaborador.
 */
export const escalasAcao = definirRecurso({
  nome: 'escalas_acao',
  rotulo: 'Escalas das ações',
  singular: 'Escala',
  icone: 'calendario',
  campoTitulo: 'pessoa_nome',
  ordemPadrao: 'data',
  descricao: 'Quem trabalha em que dia, ponto e horário de cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'pessoa_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome', tipo: 'texto', max: 120, lista: true, somenteLeitura: true },
    { nome: 'pessoa_tipo', rotulo: 'Função', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ponto', rotulo: 'Ponto', tipo: 'texto', max: 120, lista: true },
    { nome: 'turno', rotulo: 'Turno', tipo: 'texto', max: 40 },
    { nome: 'horario_inicio', rotulo: 'Hora de início', tipo: 'texto', max: 5 },
    { nome: 'horario_fim', rotulo: 'Hora de fim', tipo: 'texto', max: 5 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PLANEADA', lista: true, filtro: true },
    { nome: 'substituto_id', rotulo: 'Substituto', tipo: 'ref', ref: 'colaboradores' },
    { nome: 'substituto_nome', rotulo: 'Nome do substituto', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'motivo_substituicao', rotulo: 'Motivo da substituição', tipo: 'texto', max: 1000 },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of [...SO_SERVIDOR, 'substituto_nome']) if (k in valores) pondo(k, (atual?.[k] ?? null) as Valor);
      if (atual) {
        if (final.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
        if (final.pessoa_id !== atual.pessoa_id) { erros.pessoa_id = 'A pessoa não se altera: use a substituição.'; return; }
        if (final.data !== atual.data) { erros.data = 'A data não se altera.'; return; }
      }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.pessoa_id)); } catch { erros.pessoa_id = 'Pessoa inexistente.'; return; }
      if (!atual && pessoa.status !== 'ATIVO') { erros.pessoa_id = 'A pessoa escalada precisa de estar ativa.'; return; }
      pondo('pessoa_nome', String(pessoa.nome ?? ''));
      if (!atual && final.status !== 'PLANEADA' && final.status !== undefined && final.status !== null) { erros.status = 'Uma escala nova nasce planeada.'; return; }
      const outras = servicos.store.todos('escalas_acao').filter((r) => !r.arquivado && r.id !== atual?.id && r.empresa_id === (atual?.empresa_id ?? usuario.empresa_id));
      if (outras.some((r) => r.acao_id === final.acao_id && r.pessoa_id === final.pessoa_id && r.data === final.data)) { erros.data = 'Esta pessoa já tem escala neste dia da ação.'; return; }
      if (final.status === 'SUBSTITUIDA') {
        if (!final.substituto_id) { erros.substituto_id = 'Indique o substituto.'; return; }
        if (final.substituto_id === final.pessoa_id) { erros.substituto_id = 'O substituto tem de ser outra pessoa.'; return; }
        if (!String(final.motivo_substituicao ?? '').trim()) { erros.motivo_substituicao = 'Indique o motivo da substituição.'; return; }
        let sub;
        try { sub = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.substituto_id)); } catch { erros.substituto_id = 'Substituto inexistente.'; return; }
        if (sub.status !== 'ATIVO') { erros.substituto_id = 'O substituto precisa de estar ativo.'; return; }
        pondo('substituto_nome', String(sub.nome ?? ''));
      } else { pondo('substituto_nome', null); }
    },
  },
});
