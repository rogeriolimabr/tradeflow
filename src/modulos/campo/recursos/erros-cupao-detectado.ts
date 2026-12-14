import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { erroTratarErroCupao } from '../integridade-cupao.ts';
import type { EstadoErro } from '../integridade-cupao.ts';

const TIPOS = [op('SALDO_NEGATIVO', 'Saldo negativo', 'vermelho'), op('DUPLICADO', 'Número duplicado', 'vermelho'), op('FORA_SERIE', 'Fora da série', 'amarelo'), op('SEM_ENTREGA', 'Sem entrega', 'amarelo'),
  op('SERIE_SOBREPOSTA', 'Série sobreposta', 'azul'), op('TALAO_DIVERGENTE', 'Talão divergente', 'azul'), op('OUTRO', 'Outro', 'cinza')];
const SEVERIDADES = [op('baixa', 'Baixa', 'amarelo'), op('media', 'Média', 'azul'), op('alta', 'Alta', 'vermelho'), op('critica', 'Crítica', 'roxo')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('EM_ANALISE', 'Em análise', 'azul'), op('CORRIGIDO', 'Corrigido', 'verde'), op('IGNORADO', 'Ignorado', 'cinza'), op('FALSO_POSITIVO', 'Falso positivo', 'roxo')];
const SO_SERVIDOR = ['status', 'acao_nome', 'corrigido_por_id', 'corrigido_por_nome', 'corrigido_em', 'data_analise'];
const FINAIS = ['CORRIGIDO', 'IGNORADO', 'FALSO_POSITIVO'];

/**
 * Erro de cupão detetado (réplica de ErroCupaoDetectado / corretorCupoesIA do Base44): fica registado com tipo, severidade, número afetado e movimentos
 * envolvidos; nasce PENDENTE com ação e hora da análise do servidor; só a supervisão trata (em análise, corrigido, ignorado, falso positivo) com
 * quem/quando do servidor e nota opcional; o que já foi tratado não volta atrás; não se arquiva. A deteção automática (IA) fica de fora.
 */
export const errosCupaoDetectado = definirRecurso({
  nome: 'erros_cupao_detectado',
  rotulo: 'Erros de cupões',
  singular: 'Erro de cupão',
  icone: 'alerta',
  campoTitulo: 'descricao',
  ordemPadrao: '-criado_em',
  descricao: 'Erros de integridade dos cupões (saldo, duplicados, séries, talão) para a supervisão tratar.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'tipo_erro', rotulo: 'Tipo de erro', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'severidade', rotulo: 'Severidade', tipo: 'enum', opcoes: SEVERIDADES, padrao: 'media', lista: true, filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200 },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true },
    { nome: 'numero_afetado', rotulo: 'Número afetado', tipo: 'texto', max: 100, lista: true, ajuda: 'Número, intervalo (100-200) ou saldo (Saldo: -5).' },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 2000 },
    { nome: 'caminho_resolucao', rotulo: 'Como resolver', tipo: 'texto', max: 2000 },
    { nome: 'acao_sugerida', rotulo: 'Ação sugerida', tipo: 'texto', max: 300 },
    { nome: 'quem_entregou', rotulo: 'Quem entregou', tipo: 'texto', max: 200 },
    { nome: 'quem_recebeu', rotulo: 'Quem recebeu', tipo: 'texto', max: 200 },
    { nome: 'movimentos_ids', rotulo: 'Movimentos envolvidos', tipo: 'texto', max: 2000, ajuda: 'Identificadores separados por vírgula.' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'corrigido_por_id', rotulo: 'Tratado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'corrigido_por_nome', rotulo: 'Tratado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'corrigido_em', rotulo: 'Tratado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'nota_correcao', rotulo: 'Nota da supervisão', tipo: 'texto', max: 500 },
    { nome: 'batch_id', rotulo: 'Lote de análise', tipo: 'texto', max: 64 },
    { nome: 'data_analise', rotulo: 'Analisado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: (_r, { pode }) => veEquipa(pode),
  distribuicoes: [{ titulo: 'Erros por estado', campo: 'status' }, { titulo: 'Erros por tipo', campo: 'tipo_erro' }],
  pendencias: [{ chave: 'por_tratar', rotulo: 'Erros de cupões por tratar', teste: (r) => r.status === 'PENDENTE' || r.status === 'EM_ANALISE' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // o erro fica como foi registado; só a nota se escreve, pela supervisão e enquanto não está tratado
        for (const k of Object.keys(valores)) {
          if (k === 'nota_correcao' && veEquipa(pode) && !FINAIS.includes(String(atual.status))) continue;
          fixar(k, (atual[k] as string | null | undefined) ?? null);
        }
        return;
      }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('status', 'PENDENTE');
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (!vazio(final.colaborador_id)) {
        let pessoa = null;
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
        fixar('promotora_nome', String(pessoa.nome ?? ''));
      }
      fixar('acao_nome', String(acao.nome ?? ''));
      fixar('data_analise', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um erro de cupão não se arquiva: marca-se como tratado.'); },
  },
  acoes: [
    ...([['analisar', 'Pôr em análise', 'EM_ANALISE'], ['corrigir', 'Marcar corrigido', 'CORRIGIDO'], ['ignorar', 'Ignorar', 'IGNORADO'], ['falso_positivo', 'Falso positivo', 'FALSO_POSITIVO']] as const).map(([chave, rotulo, novo]): DefAcao => ({
      chave, rotulo, icone: 'acao', permissao: 'editar', tom: novo === 'IGNORADO' ? 'perigo' : undefined,
      visivel: (r) => !FINAIS.includes(String(r.status)) && !(novo === 'EM_ANALISE' && r.status === 'EM_ANALISE'),
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroTratarErroCupao({ veEquipa: veEquipa(pode), estado: String(registro.status ?? ''), novo: novo as EstadoErro });
        if (e) falhar(e.status, e.erro);
        const final = novo !== 'EM_ANALISE';
        return servicos.registros.atualizar(usuario, 'erros_cupao_detectado', String(registro.id), {}, { porServico: true, definir: {
          status: novo, corrigido_por_id: final ? usuario.id : null, corrigido_por_nome: final ? usuario.nome : null, corrigido_em: final ? new Date().toISOString() : null,
        } });
      },
    })),
  ],
});
