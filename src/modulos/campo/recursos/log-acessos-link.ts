import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

const TIPOS = [op('INSCRICAO', 'Inscrição', 'azul'), op('CAMPO', 'Campo', 'verde'), op('CLIENTE', 'Cliente', 'roxo')];
const RESULTADOS = [op('SESSAO_ABERTA', 'Sessão aberta', 'verde'), op('ACESSO_INVALIDO', 'Acesso inválido', 'vermelho'), op('LINK_REVOGADO', 'Link revogado', 'amarelo'),
  op('LINK_EXPIRADO', 'Link expirado', 'amarelo'), op('REDIRECIONADO_MEU_PAINEL', 'Redirecionado ao painel', 'azul')];

/**
 * Log de acessos aos links das ações (réplica de LogAcessoLink de gerirLinksAcao): quem abriu que link, quando, de onde e com que
 * resultado. Só a gestão lê (o Base44 só deixa o admin listar) e é um registo imutável: não se edita; arquiva-se. Sem identificador
 * fica «anónimo». A hora é sempre a do servidor.
 */
export const logAcessosLink = definirRecurso({
  nome: 'log_acessos_link',
  rotulo: 'Acessos aos links',
  singular: 'Acesso',
  icone: 'link',
  campoTitulo: 'identificador',
  ordemPadrao: '-criado_em',
  descricao: 'Quem abriu os links das ações e com que resultado.',
  campos: [
    { nome: 'link_id', rotulo: 'Link', tipo: 'ref', ref: 'links_acao', lista: true, filtro: true },
    { nome: 'token', rotulo: 'Token', tipo: 'texto', max: 100 },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'identificador', rotulo: 'Identificador', tipo: 'texto', max: 240, lista: true },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 180 },
    { nome: 'ip', rotulo: 'IP', tipo: 'texto', max: 64 },
    { nome: 'user_agent', rotulo: 'Navegador', tipo: 'texto', max: 300 },
    { nome: 'timezone', rotulo: 'Fuso horário', tipo: 'texto', max: 80 },
    { nome: 'device', rotulo: 'Dispositivo', tipo: 'texto', max: 20 },
    { nome: 'resultado', rotulo: 'Resultado', tipo: 'enum', opcoes: RESULTADOS, padrao: 'SESSAO_ABERTA', lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros }) {
      if (atual) { erros.resultado = 'O registo de acesso não se altera.'; return; }
      if (vazio(final.identificador)) { valores.identificador = 'anónimo' as Valor; final.identificador = 'anónimo' as Valor; }
    },
  },
});
