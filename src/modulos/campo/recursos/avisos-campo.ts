import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { erroPeriodoAviso } from '../guias-avisos.ts';

const TIPOS = [op('info', 'Informação', 'azul'), op('alerta', 'Alerta', 'amarelo'), op('urgente', 'Urgente', 'vermelho'), op('sucesso', 'Sucesso', 'verde'), op('promocao', 'Promoção', 'azul'), op('destaque', 'Destaque', 'verde')];
const PUBLICOS = [op('TODOS', 'Todos', 'cinza'), op('PROMOTORAS', 'Promotoras', 'azul'), op('SUPERVISORES', 'Supervisores', 'azul'), op('COORDENADORES', 'Coordenadores', 'azul'), op('CLIENTE', 'Cliente', 'cinza')];

/**
 * Aviso do campo (réplica de AvisoCampo/enviarAvisoFlowCampo): título e mensagem obrigatórios, tipo e público-alvo de listas fixas,
 * período de exibição coerente. Quem o criou (nome e e-mail) vem sempre do servidor. Quem pode criar é decidido pela permissão
 * (gestão e supervisão); todos os perfis do campo leem. Não se apaga: desativa-se (ativo = não).
 */
export const avisosCampo = definirRecurso({
  nome: 'avisos_campo',
  rotulo: 'Avisos do campo',
  singular: 'Aviso',
  icone: 'lista',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Avisos e comunicados para a equipa de campo.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'texto', obrigatorio: true, max: 1000 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'info', lista: true, filtro: true },
    { nome: 'publico_alvo', rotulo: 'Público', tipo: 'enum', opcoes: PUBLICOS, padrao: 'TODOS', lista: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'fixado', rotulo: 'Fixado', tipo: 'booleano', padrao: false },
    { nome: 'destaque', rotulo: 'Destaque', tipo: 'booleano', padrao: false },
    { nome: 'exibe_de', rotulo: 'Exibir de', tipo: 'data' },
    { nome: 'exibe_ate', rotulo: 'Exibir até', tipo: 'data' },
    { nome: 'criado_por_nome', rotulo: 'Autor', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'criado_por_email', rotulo: 'E-mail do autor', tipo: 'texto', max: 200, somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, falhar }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      fixar('titulo', String(final.titulo ?? '').trim()); fixar('mensagem', String(final.mensagem ?? '').trim());
      if (!final.titulo) erros.titulo = 'Indique o título.';
      if (!final.mensagem) erros.mensagem = 'Indique a mensagem.';
      const periodo = erroPeriodoAviso(final.exibe_de as string | null, final.exibe_ate as string | null);
      if (periodo) erros.exibe_ate = periodo;
      if (atual) {
        for (const k of ['criado_por_nome', 'criado_por_email']) if (String(final[k] ?? '') !== String(atual[k] ?? '')) { falhar(422, 'O autor do aviso não se altera.'); return; }
        return;
      }
      fixar('criado_por_nome', String(usuario.nome ?? '')); fixar('criado_por_email', String(usuario.email ?? ''));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um aviso não se apaga: desative-o.'); },
  },
});
