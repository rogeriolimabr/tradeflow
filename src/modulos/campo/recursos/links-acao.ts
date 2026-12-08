import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

const TIPOS = [op('INSCRICAO', 'Inscrição', 'azul'), op('CAMPO', 'Campo', 'verde'), op('CLIENTE', 'Cliente', 'roxo')];
const SO_SERVIDOR = ['acao_nome', 'marca', 'token', 'revogado_em', 'acessos', 'ultimo_acesso_em', 'ultimo_usuario_email'];
const agora = () => new Date().toISOString();

/**
 * Links das ações (réplica de LinkAcao e gerirLinksAcao): inscrição, campo e cliente. Só a gestão gera e revoga (o Base44 só
 * deixa o admin). O token (32 bytes aleatórios em hex, único) e os contadores são só do servidor. Gerar um link revoga os ativos
 * do mesmo tipo na mesma ação. Revogar é definitivo (sem reativar) e não se apaga.
 */
export const linksAcao = definirRecurso({
  nome: 'links_acao',
  rotulo: 'Links das ações',
  singular: 'Link',
  icone: 'link',
  campoTitulo: 'acao_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Links de inscrição, de campo e do cliente de cada ação.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'token', rotulo: 'Token', tipo: 'texto', max: 100, somenteLeitura: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true, ajuda: 'Só passa de ativo a revogado; nunca se reativa.' },
    { nome: 'expira_com_acao', rotulo: 'Expira com a ação', tipo: 'booleano', padrao: true },
    { nome: 'valido_de', rotulo: 'Válido de', tipo: 'texto', max: 30 },
    { nome: 'valido_ate', rotulo: 'Válido até', tipo: 'texto', max: 30 },
    { nome: 'revogado_em', rotulo: 'Revogado em', tipo: 'texto', max: 30, somenteLeitura: true },
    { nome: 'revogacao_motivo', rotulo: 'Motivo da revogação', tipo: 'texto', max: 500 },
    { nome: 'acessos', rotulo: 'Acessos', tipo: 'inteiro', padrao: 0, lista: true, somenteLeitura: true },
    { nome: 'ultimo_acesso_em', rotulo: 'Último acesso', tipo: 'texto', max: 30, somenteLeitura: true },
    { nome: 'ultimo_usuario_email', rotulo: 'Último utilizador', tipo: 'texto', max: 240, somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, (atual?.[k] ?? (k === 'acessos' ? 0 : null)) as Valor);
      if (atual) {
        // Revogar é definitivo: ativo só passa de verdadeiro a falso (e carimba a hora do servidor); nunca se reativa.
        if (atual.ativo === false) pondo('ativo', false);
        else if (final.ativo === false) pondo('revogado_em', agora());
        else pondo('ativo', true);
        if (final.acao_id !== atual.acao_id) { erros.acao_id = 'A ação não se altera.'; return; }
        if (final.tipo !== atual.tipo) { erros.tipo = 'O tipo não se altera: gere outro link.'; return; }
        return;
      }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      pondo('acao_nome', String(acao.nome ?? ''));
      pondo('marca', null);
      pondo('token', Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(''));
      pondo('ativo', true);
      pondo('acessos', 0);
      // Gerar revoga os links ativos do mesmo tipo na ação (só depois de tudo validado).
      if (Object.keys(erros).length) return;
      for (const r of servicos.store.todos('links_acao')) {
        if (r.arquivado || !r.ativo || r.empresa_id !== usuario.empresa_id || r.acao_id !== final.acao_id || r.tipo !== final.tipo) continue;
        servicos.registros.atualizar(usuario, 'links_acao', String(r.id), { ativo: false, revogacao_motivo: 'Substituído por um link novo' });
      }
    },
  },
  acoes: [
    // Réplica de "revogar": só a gestão; definitivo; não reativa.
    { chave: 'revogar', rotulo: 'Revogar', icone: 'bloquear', permissao: 'arquivar',
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (!registro.ativo) return falhar(409, 'O link já está revogado.');
        servicos.registros.atualizar(usuario, 'links_acao', String(registro.id), { ativo: false });
        return { revogado: true };
      } },
  ],
});
