import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda } from '../regras.js';
import { erroTextoObservacao, lerAnexos } from '../observacoes.ts';

const TIPOS = [op('JUSTIFICATIVA_FALTA', 'Justificação de falta', 'vermelho'), op('OBSERVACAO_OPERACIONAL', 'Observação operacional', 'azul'), op('VERIFICACAO_CLIENTE', 'Verificação do cliente', 'verde'), op('OUTRO', 'Outro', 'cinza')];
const REFS = [op('PRESENCA', 'Presença', 'cinza'), op('DIA', 'Dia', 'cinza'), op('LOJA', 'Loja', 'cinza'), op('PROMOTORA', 'Promotora', 'cinza'), op('ACAO', 'Ação', 'cinza'), op('TROCA', 'Troca', 'cinza')];
const SO_SERVIDOR = ['acao_nome', 'colaborador_nome', 'autor_id', 'autor_nome', 'data_hora'];

/**
 * Observação de campo (réplica de ObservacaoCampo / gerirObservacoesCampo do Base44): justificação de falta, nota operacional ou
 * verificação pedida ao cliente, com até 10 anexos. Só a supervisão e a gestão escrevem (a promotora nem lê); o texto é obrigatório;
 * ação, autor e hora vêm do servidor; é um registo imutável (não se edita nem se apaga). `visivel_cliente` (por omissão sim) decide
 * se o cliente a vê no painel dele.
 */
export const observacoesCampo = definirRecurso({
  nome: 'observacoes_campo',
  rotulo: 'Observações de campo',
  singular: 'Observação',
  icone: 'nota',
  campoTitulo: 'texto',
  ordemPadrao: '-criado_em',
  descricao: 'Justificações de falta, notas operacionais e verificações para o cliente.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'OBSERVACAO_OPERACIONAL', obrigatorio: true, lista: true, filtro: true },
    { nome: 'referencia_tipo', rotulo: 'Refere-se a', tipo: 'enum', opcoes: REFS, padrao: 'DIA', filtro: true },
    { nome: 'referencia_id', rotulo: 'Referência (id)', tipo: 'texto', max: 80 },
    { nome: 'referencia_label', rotulo: 'Referência', tipo: 'texto', max: 300 },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 180 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'texto', rotulo: 'Observação', tipo: 'texto', max: 4000, obrigatorio: true, lista: true },
    { nome: 'anexos', rotulo: 'Anexos (JSON)', tipo: 'texto', max: 6000, ajuda: 'Lista de {file_uri, nome, tipo_mime, tamanho}; no máximo 10.' },
    { nome: 'autor_id', rotulo: 'Autor (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'autor_nome', rotulo: 'Autor', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'visivel_cliente', rotulo: 'Visível ao cliente', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'data_hora', rotulo: 'Registada em', tipo: 'dataHora', somenteLeitura: true },
  ],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      if (atual) { erros.texto = 'A observação não se altera.'; return; }
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) fixar(k, null);
      const e = erroTextoObservacao(vazio(final.texto) ? null : String(final.texto));
      if (e) erros.texto = e;
      const a = lerAnexos(vazio(final.anexos) ? null : String(final.anexos));
      if (a.erro) erros.anexos = a.erro;
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (!vazio(final.colaborador_id)) {
        let pessoa = null;
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
        fixar('colaborador_nome', String(pessoa.nome ?? ''));
      }
      if (Object.keys(erros).length) return;
      fixar('texto', String(final.texto).trim());
      if (!a.erro) fixar('anexos', a.anexos.length ? JSON.stringify(a.anexos) : null);
      if (vazio(final.data)) fixar('data', dataDeLuanda());
      fixar('acao_nome', String(acao.nome ?? '')); fixar('autor_id', usuario.id ?? null); fixar('autor_nome', usuario.nome ?? null); fixar('data_hora', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma observação não se arquiva.'); },
  },
});
