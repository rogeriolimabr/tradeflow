import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

const TIPOS = [op('boolean', 'Sim/Não', 'azul'), op('string', 'Texto', 'azul'), op('number', 'Número', 'azul')];

/**
 * Definição do sistema do campo (réplica de ConfiguracaoSistemaCampo): chave única por empresa, tipo boolean/string/number e
 * valor coerente com o tipo (boolean = true/false, number = número finito). Só a gestão lê e grava; quem alterou e quando vêm
 * do servidor e cada alteração deixa uma entrada em `log_configuracao_campo`. Não se apaga.
 */
export const configuracaoSistemaCampo = definirRecurso({
  nome: 'configuracao_sistema_campo',
  rotulo: 'Configuração do sistema',
  singular: 'Definição',
  icone: 'lista',
  campoTitulo: 'chave',
  ordemPadrao: 'chave',
  descricao: 'Interruptores e valores de configuração do campo.',
  campos: [
    { nome: 'chave', rotulo: 'Chave', tipo: 'texto', obrigatorio: true, max: 80, lista: true, busca: true },
    { nome: 'valor', rotulo: 'Valor', tipo: 'texto', obrigatorio: true, max: 500, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'boolean', obrigatorio: true, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 500 },
    { nome: 'grupo', rotulo: 'Grupo', tipo: 'texto', max: 80, lista: true, filtro: true },
    { nome: 'atualizado_por_id', rotulo: 'Atualizado por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'atualizado_por_email', rotulo: 'Atualizado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'atualizado_por_nome', rotulo: 'Nome de quem atualizou', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'atualizado_em', rotulo: 'Atualizado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      fixar('chave', String(final.chave ?? '').trim()); fixar('valor', String(final.valor ?? '').trim());
      if (!final.chave) { erros.chave = 'Indique a chave.'; return; }
      const tipo = String(final.tipo ?? 'boolean');
      if (tipo === 'boolean' && final.valor !== 'true' && final.valor !== 'false') erros.valor = 'Use true ou false.';
      else if (tipo === 'number' && (final.valor === '' || !Number.isFinite(Number(final.valor)))) erros.valor = 'Indique um número.';
      else if (final.valor === '') erros.valor = 'Indique o valor.';
      const repetida = servicos.store.todos('configuracao_sistema_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.id !== atual?.id && r.chave === final.chave);
      if (repetida) erros.chave = 'Já existe uma definição com esta chave.';
      fixar('atualizado_por_id', usuario.id ?? null); fixar('atualizado_por_email', String(usuario.email ?? ''));
      fixar('atualizado_por_nome', String(usuario.nome ?? '')); fixar('atualizado_em', new Date().toISOString());
    },
    depois({ acao, registro, atual, usuario, servicos }) {
      if (acao !== 'criar' && acao !== 'editar') return;
      if (acao === 'editar' && String(atual?.valor ?? '') === String(registro.valor ?? '') && String(atual?.tipo ?? '') === String(registro.tipo ?? '')) return;
      try {
        servicos.registros.criar(usuario, 'log_configuracao_campo', {
          tipo: 'CONFIGURACAO_SISTEMA', alvo_tipo: 'configuracao_sistema_campo', alvo_id: String(registro.id),
          resumo: acao === 'criar' ? `Definição ${registro.chave} criada` : `Definição ${registro.chave} alterada`,
          antes_json: atual ? JSON.stringify({ valor: atual.valor, tipo: atual.tipo }) : '', depois_json: JSON.stringify({ valor: registro.valor, tipo: registro.tipo }),
        }, { porServico: true });
      } catch { /* o log é auxiliar */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma definição não se apaga.'); },
  },
});
