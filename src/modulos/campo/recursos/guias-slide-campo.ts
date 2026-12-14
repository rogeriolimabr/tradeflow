import { definirRecurso } from '../../../nucleo/definir.ts';
import { FUNCOES_GUIA, listaDeBloqueios, listaDeTextos } from '../guias-avisos.ts';

/**
 * Slide do guia (réplica de GuiaSlideCampo): semana 1 a 4 e título obrigatórios; funções (lista JSON, vazio = todas), passos
 * (lista JSON de textos) e bloqueios (lista JSON de {msg, tipo}) validados e gravados limpos. Só a gestão grava; os perfis do
 * campo leem. Não se apaga: desativa-se.
 */
export const guiasSlideCampo = definirRecurso({
  nome: 'guias_slide_campo',
  rotulo: 'Guias: slides',
  singular: 'Slide do guia',
  icone: 'lista',
  campoTitulo: 'titulo',
  ordemPadrao: 'semana',
  descricao: 'Slides passo a passo do guia de formação do campo.',
  campos: [
    { nome: 'semana', rotulo: 'Semana (1–4)', tipo: 'inteiro', obrigatorio: true, min: 1, max: 4, lista: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', padrao: 0, min: 0, lista: true },
    { nome: 'funcoes', rotulo: 'Funções (JSON)', tipo: 'texto', max: 400, padrao: '[]', ajuda: 'Lista JSON; vazio = todas as funções.' },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'icone', rotulo: 'Ícone', tipo: 'texto', max: 60 },
    { nome: 'cor', rotulo: 'Cor', tipo: 'texto', max: 100 },
    { nome: 'passos', rotulo: 'Passos (JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
    { nome: 'bloqueios', rotulo: 'Bloqueios (JSON)', tipo: 'textoLongo', max: 4000, padrao: '[]' },
    { nome: 'exemplo', rotulo: 'Exemplo', tipo: 'textoLongo', max: 1000 },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ valores, final, erros }) {
      valores.titulo = final.titulo = String(final.titulo ?? '').trim();
      if (!final.titulo) erros.titulo = 'Indique o título.';
      const funcoes = listaDeTextos(final.funcoes as string | null);
      if (funcoes === null) erros.funcoes = 'As funções têm de ser uma lista JSON de textos.';
      else if (funcoes.some((f) => !(FUNCOES_GUIA as readonly string[]).includes(f))) erros.funcoes = 'Função desconhecida.';
      else valores.funcoes = final.funcoes = JSON.stringify(funcoes);
      const passos = listaDeTextos(final.passos as string | null);
      if (passos === null) erros.passos = 'Os passos têm de ser uma lista JSON de textos.'; // nosemgrep: ajinabraham.njsscan.generic.hardcoded_secrets.node_password — mensagem de erro, não é senha
      else valores.passos = final.passos = JSON.stringify(passos);
      const bloqueios = listaDeBloqueios(final.bloqueios as string | null);
      if (bloqueios === null) erros.bloqueios = 'Os bloqueios têm de ser uma lista JSON de {msg, tipo}, com mensagem.';
      else valores.bloqueios = final.bloqueios = JSON.stringify(bloqueios);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um slide do guia não se apaga: desative-o.'); },
  },
});
