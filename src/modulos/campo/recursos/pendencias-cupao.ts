import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroResolverPendencia } from '../integridade-cupao.ts';

const TIPOS = [op('DIVERGENCIA_CONFERENCIA', 'Divergência na conferência', 'amarelo'), op('FECHO_DECLARADO_DIVERGENTE', 'Fecho declarado divergente', 'vermelho')];
const SO_SERVIDOR = ['resolvido', 'resolvido_por_id', 'resolvido_por_nome', 'resolvido_em', 'acao_nome', 'promotora_nome'];

/**
 * Pendência de cupão (réplica de PendenciaCupao do Base44): fica registada quando a conferência ou o fecho declarado não batem com o saldo do sistema;
 * a promotora regista a sua, a supervisão vê todas; nasce por resolver; só a supervisão resolve, uma só vez, com quem/quando do servidor; não se arquiva.
 */
export const pendenciasCupao = definirRecurso({
  nome: 'pendencias_cupao',
  rotulo: 'Pendências de cupões',
  singular: 'Pendência de cupão',
  icone: 'alerta',
  campoTitulo: 'mensagem',
  ordemPadrao: '-criado_em',
  descricao: 'Divergências entre o saldo de cupões do sistema e o declarado pela promotora.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'texto', max: 1000, obrigatorio: true },
    { nome: 'registros_envolvidos', rotulo: 'Registos envolvidos', tipo: 'texto', max: 2000, ajuda: 'Identificadores separados por vírgula.' },
    { nome: 'saldo_sistema', rotulo: 'Saldo do sistema', tipo: 'numero', padrao: 0 },
    { nome: 'declarado', rotulo: 'Declarado', tipo: 'numero', padrao: 0 },
    { nome: 'resolvido', rotulo: 'Resolvido', tipo: 'booleano', padrao: false, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'resolvido_por_id', rotulo: 'Resolvido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'resolvido_por_nome', rotulo: 'Resolvido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'resolvido_em', rotulo: 'Resolvido em', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Pendências por tipo', campo: 'tipo' }],
  pendencias: [{ chave: 'por_resolver', rotulo: 'Pendências de cupões por resolver', teste: (r) => r.resolvido !== true }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) { for (const k of Object.keys(valores)) fixar(k, (atual[k] as string | boolean | null | undefined) ?? null); return; } // fica como foi registada
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('resolvido', false);
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (!vazio(final.colaborador_id)) {
        let pessoa = null;
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
        fixar('promotora_nome', String(pessoa.nome ?? ''));
      }
      fixar('acao_nome', String(acao.nome ?? ''));
      if (vazio(final.data)) fixar('data', dataDeLuanda());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma pendência de cupão não se arquiva: resolve-se.'); },
  },
  acoes: [{
    chave: 'resolver', rotulo: 'Resolver', icone: 'acao', permissao: 'editar', visivel: (r) => r.resolvido !== true,
    executar: ({ registro, usuario, servicos, pode, falhar }): ReturnType<DefAcao['executar']> => {
      const e = erroResolverPendencia({ veEquipa: veEquipa(pode), resolvido: registro.resolvido === true });
      if (e) falhar(e.status, e.erro);
      return servicos.registros.atualizar(usuario, 'pendencias_cupao', String(registro.id), {}, { porServico: true, definir: {
        resolvido: true, resolvido_por_id: usuario.id, resolvido_por_nome: usuario.nome, resolvido_em: new Date().toISOString(),
      } });
    },
  }],
});
