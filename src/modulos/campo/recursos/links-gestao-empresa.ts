import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { TIPOS_LINK_GESTAO, hashTokenGestao, normalizarEmailsLink, novoTokenGestao } from '../gestao-empresa.ts';

const TIPOS = [op('GESTAO', 'Gestão', 'azul'), op('CADASTRO', 'Cadastro', 'verde')];
const SO_SERVIDOR = ['empresa_nome', 'token_hash', 'revogado_em', 'acessos', 'ultimo_acesso_em'];
const agora = () => new Date().toISOString();
/** Rotações emitidas pela ação `novo_token` (id → hash novo): só assim o hash muda, nunca por um pedido do cliente. */
const rotacoes = new Map<string, string>();

/**
 * Link de gestão da empresa (réplica de LinkGestaoEmpresaCampo): só a gestão cria e revoga. Só o hash SHA-256 do token fica guardado;
 * o token em claro só aparece uma vez, na ação `novo_token`. E-mails autorizados normalizados (1 a 20, sem repetidos), validade
 * obrigatória e futura. Revogar é definitivo; contadores e hash são só do servidor; não se arquiva.
 */
export const linksGestaoEmpresa = definirRecurso({
  nome: 'links_gestao_empresa',
  rotulo: 'Links de gestão da empresa',
  singular: 'Link de gestão',
  icone: 'link',
  campoTitulo: 'empresa_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Links para a gestão da empresa ver o painel, com e-mails autorizados e validade.',
  campos: [
    { nome: 'empresa_nome', rotulo: 'Empresa', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'GESTAO', lista: true, filtro: true },
    { nome: 'emails_autorizados', rotulo: 'E-mails autorizados', tipo: 'texto', max: 2000, obrigatorio: true, ajuda: 'Lista JSON de e-mails, ex.: ["a@x.ao"].' },
    { nome: 'token_hash', rotulo: 'Hash do token', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true, ajuda: 'Só passa de ativo a revogado; nunca se reativa.' },
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'dataHora', obrigatorio: true, lista: true },
    { nome: 'revogado_em', rotulo: 'Revogado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'acessos', rotulo: 'Acessos', tipo: 'inteiro', padrao: 0, somenteLeitura: true },
    { nome: 'ultimo_acesso_em', rotulo: 'Último acesso', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) if (k in valores) pondo(k, (atual?.[k] ?? (k === 'acessos' ? 0 : null)) as Valor);
      const rodado = atual ? rotacoes.get(String(atual.id)) : undefined;
      if (rodado) { rotacoes.delete(String(atual?.id)); pondo('token_hash', rodado); }
      const { emails, erro } = normalizarEmailsLink(final.emails_autorizados);
      if (erro) erros.emails_autorizados = erro; else pondo('emails_autorizados', JSON.stringify(emails));
      if (!(TIPOS_LINK_GESTAO as readonly string[]).includes(String(final.tipo))) erros.tipo = 'Tipo inválido.';
      if (atual) {
        if (atual.ativo === false) pondo('ativo', false);
        else if (final.ativo === false) pondo('revogado_em', agora());
        else pondo('ativo', true);
        if (final.tipo !== atual.tipo) erros.tipo = 'O tipo não se altera: gere outro link.';
        return;
      }
      const exp = Date.parse(String(final.expira_em ?? ''));
      if (!Number.isFinite(exp) || exp <= Date.now()) erros.expira_em = 'A validade tem de ser no futuro.';
      let empresa = null;
      try { empresa = servicos.store.obter('empresas', String(usuario.empresa_id)); } catch { empresa = null; }
      pondo('empresa_nome', String(empresa?.nome ?? ''));
      // Hash provisório de um segredo que ninguém conhece: o link só serve depois de `novo_token`.
      pondo('token_hash', hashTokenGestao(novoTokenGestao()));
      pondo('ativo', true);
      pondo('acessos', 0);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um link de gestão não se arquiva: revogue-o.'); },
  },
  acoes: [
    // Emite um token novo (o antigo deixa de servir) e devolve-o uma só vez.
    { chave: 'novo_token', rotulo: 'Gerar token', icone: 'chave', permissao: 'editar',
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (!registro.ativo) return falhar(409, 'O link está revogado.');
        const token = novoTokenGestao();
        rotacoes.set(String(registro.id), hashTokenGestao(token));
        try { servicos.registros.atualizar(usuario, 'links_gestao_empresa', String(registro.id), { expira_em: registro.expira_em }); } finally { rotacoes.delete(String(registro.id)); }
        return { token };
      } },
    { chave: 'revogar', rotulo: 'Revogar', icone: 'bloquear', permissao: 'arquivar',
      executar: ({ registro, usuario, servicos, falhar }) => {
        if (!registro.ativo) return falhar(409, 'O link já está revogado.');
        servicos.registros.atualizar(usuario, 'links_gestao_empresa', String(registro.id), { ativo: false });
        return { revogado: true };
      } },
  ],
});
