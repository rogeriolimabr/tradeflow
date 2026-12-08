import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { PAPEIS_VIS } from '../visibilidade.ts';

const PAPEIS = [op('GESTOR', 'Gestor', 'roxo'), op('SUPERVISOR', 'Supervisor', 'azul'), op('EXECUTOR', 'Executor', 'verde'), op('MERCHANDISER', 'Merchandiser', 'verde'), op('VISUALIZADOR', 'Visualizador', 'cinza')];
const SO_SERVIDOR = ['concedido_por', 'concedido_em', 'revogado_por', 'revogado_em'];

/**
 * Vínculo de uma pessoa à Visibilidade PDV (réplica de Vis_Membro): um único vínculo por pessoa e empresa; quem concedeu/revogou
 * e quando vêm do servidor; revogar = desativar (o registo fica); só se concede com o módulo ativo na empresa.
 */
export const visMembros = definirRecurso({
  nome: 'vis_membros',
  rotulo: 'Visibilidade PDV: membros',
  singular: 'Membro da Visibilidade PDV',
  icone: 'visita',
  campoTitulo: 'papel',
  ordemPadrao: '-concedido_em',
  descricao: 'Quem pode usar a Visibilidade PDV na empresa e com que papel.',
  campos: [
    { nome: 'usuario_id', rotulo: 'Pessoa', tipo: 'ref', ref: 'usuarios', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'papel', rotulo: 'Papel', tipo: 'enum', opcoes: PAPEIS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'concedido_por', rotulo: 'Concedido por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'concedido_em', rotulo: 'Concedido em', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'revogado_por', rotulo: 'Revogado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'revogado_em', rotulo: 'Revogado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (!(PAPEIS_VIS as readonly string[]).includes(String(final.papel))) { erros.papel = 'Papel inválido.'; return; }
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      if (atual) { if (final.usuario_id !== atual.usuario_id) { erros.usuario_id = 'Não se troca a pessoa de um vínculo.'; return; } }
      const repetido = servicos.store.todos('vis_membros').find((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && r.usuario_id === final.usuario_id);
      if (repetido) { erros.usuario_id = 'Esta pessoa já tem vínculo nesta empresa; edite esse.'; return; }
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, (atual?.[k] ?? null) as Valor);
      const agora = new Date().toISOString();
      const antes = atual ? atual.ativo === true : false;
      const depois = final.ativo === true;
      if (depois && !antes) {
        const cfg = servicos.store.todos('vis_config_empresa').find((r) => !r.arquivado && r.empresa_id === empresa);
        if (cfg?.ativo !== true) { erros.ativo = 'A Visibilidade PDV não está ativa nesta empresa.'; return; }
        pondo('concedido_por', usuario.id); pondo('concedido_em', agora); pondo('revogado_por', null); pondo('revogado_em', null);
      } else if (!depois && antes) { pondo('revogado_por', usuario.id); pondo('revogado_em', agora); }
    },
  },
});
