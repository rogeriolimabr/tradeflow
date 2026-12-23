import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroAlterarExecucao, valorAnteriorExecucao } from '../execucao-roteiro.ts';
import { bonusRoteiroCompleto, regraDaAcao } from '../regras-pontuacao.ts';
import { erroEvidenciaPasso, erroRespostaPasso, listaDeTextosJson, passoVisivel, pontosDoPasso, roteiroCompleto } from '../itens-roteiro.ts';

const SO_SERVIDOR = ['pessoa_nome', 'pontos_ganhos', 'iniciado_em', 'concluido_em', 'corrigido', 'corrigido_em', 'corrigido_por_nome', 'valor_anterior'];

// tipo-unknown: valores de registos do armazenamento, validados pelo esquema
type Registo = Record<string, unknown>;
// tipo-unknown: booleano gravado como true ou 1
const verdadeiro = (v: unknown) => v === true || v === 1;
// tipo-unknown: campo de texto JSON do registo
const textos = (v: unknown) => listaDeTextosJson(typeof v === 'string' ? v : null) ?? [];

type Servicos = { store: { todos(n: string): Registo[] } };
function regrasDaEmpresa(servicos: Servicos, empresaId: string): Registo[] { return servicos.store.todos('regras_pontuacao_campo').filter((r) => !r.arquivado && r.empresa_id === empresaId); }
function pontosAtividadeDa(servicos: Servicos, empresaId: string | null | undefined, acaoId: string): number { return regraDaAcao(regrasDaEmpresa(servicos, String(empresaId)), acaoId).pontos_atividade; }
/** Ação com pontuação desligada (`pontuacao_ativa` falso) não dá pontos; sem o campo vale ligada, como no Base44. */
function pontuacaoLigada(a: Registo | undefined | null): boolean { return !a || !(a.pontuacao_ativa === false || a.pontuacao_ativa === 0); }

/**
 * Ao concluir (réplica de execucaoCampo/concluir): a resposta cumpre o tipo do passo, o passo anterior de que depende já está
 * concluído por esta pessoa, a evidência exigida existe (foto ou pendência declarada). Devolve [campo, erro] ou, se tudo certo,
 * os pontos do passo e a resposta em texto (síntese da opção, lista ou número quando o texto está vazio).
 */
function concluirPasso(item: Registo, final: Registo, todas: Registo[], pontosAtividade: number): { campo: string; erro: string } | { pontos: number; resposta: string | null } {
  const opcoes = textos(item.opcoes);
  const lista = listaDeTextosJson(final.resposta_lista as string | null);
  if (lista === null) return { campo: 'resposta_lista', erro: 'As respostas (lista) têm de ser uma lista JSON de textos.' };
  const numero = final.resposta_numero == null || final.resposta_numero === '' ? null : Number(final.resposta_numero);
  const erroResp = erroRespostaPasso({ campo_tipo: item.campo_tipo as string, tipo: item.tipo as string, opcoes, obrigatorio: verdadeiro(item.obrigatorio) },
    { resposta: final.resposta as string | null, resposta_opcao: final.resposta_opcao as string | null, resposta_numero: Number.isFinite(numero) ? numero : null, resposta_lista: lista });
  if (erroResp) return { campo: 'resposta', erro: erroResp };
  if (item.depende_de_id) {
    const feito = todas.some((x) => x.acao_id === final.acao_id && (x.colaborador_id ?? null) === (final.colaborador_id ?? null) && x.roteiro_item_id === item.depende_de_id && verdadeiro(x.concluido));
    if (!feito) return { campo: 'roteiro_item_id', erro: 'Conclua a atividade anterior obrigatória antes desta.' };
  }
  const erroEv = erroEvidenciaPasso({ exigida: verdadeiro(item.evidencia_obrigatoria), fotoId: final.evidencia_foto_id as string | null, pendente: final.evidencia_pendente as string | null });
  if (erroEv) return { campo: 'evidencia_foto_id', erro: erroEv };
  const texto = String(final.resposta ?? '').trim() || String(final.resposta_opcao ?? '').trim() || lista.join(', ') || (numero !== null && Number.isFinite(numero) ? String(numero) : '');
  return { pontos: pontosDoPasso(Number(item.pontos ?? 0), true, pontosAtividade), resposta: texto || null };
}

/**
 * Execução de um passo do roteiro da ação (réplica de ExecucaoRoteiroCampo do Base44): ação, passo e envio (request_id, único)
 * obrigatórios; a promotora regista as suas respostas; nome, pontos e horas vêm do servidor. Um passo concluído só a supervisão
 * corrige, com motivo, e o valor anterior fica guardado. Um passo por ação, pessoa e item.
 */
export const execucoesRoteiroCampo = definirRecurso({
  nome: 'execucoes_roteiro_campo',
  rotulo: 'Execução do roteiro',
  singular: 'Passo executado',
  icone: 'lista',
  campoTitulo: 'roteiro_titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Passos do roteiro da ação executados pelas promotoras.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'roteiro_item_id', rotulo: 'Passo do roteiro', tipo: 'texto', max: 80, obrigatorio: true, filtro: true },
    { nome: 'roteiro_titulo', rotulo: 'Passo', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'pessoa_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'resposta', rotulo: 'Resposta', tipo: 'textoLongo', max: 4000 },
    { nome: 'resposta_opcao', rotulo: 'Opção escolhida', tipo: 'texto', max: 200 },
    { nome: 'resposta_numero', rotulo: 'Resposta numérica', tipo: 'numero' },
    { nome: 'resposta_lista', rotulo: 'Respostas (lista)', tipo: 'textoLongo', max: 4000 },
    { nome: 'concluido', rotulo: 'Concluído', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'pontos_ganhos', rotulo: 'Pontos ganhos', tipo: 'numero', padrao: 0, somenteLeitura: true },
    { nome: 'evidencia_foto_id', rotulo: 'Foto de evidência', tipo: 'ref', ref: 'fotos_acao' },
    { nome: 'evidencia_pendente', rotulo: 'Evidência pendente', tipo: 'enum', opcoes: [op('FOTO_NA_FILA', 'Foto na fila', 'amarelo'), op('SEM_FOTO_DECLARADA', 'Sem foto declarada', 'vermelho')] },
    { nome: 'iniciado_em', rotulo: 'Iniciado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'concluido_em', rotulo: 'Concluído em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', obrigatorio: true, max: 64, oculto: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('ONLINE', 'Online', 'verde'), op('OFFLINE', 'Offline', 'amarelo')], padrao: 'ONLINE' },
    { nome: 'corrigido', rotulo: 'Corrigido', tipo: 'booleano', padrao: false, somenteLeitura: true },
    { nome: 'corrigido_em', rotulo: 'Corrigido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'corrigido_por_nome', rotulo: 'Corrigido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'motivo_correcao', rotulo: 'Motivo da correção', tipo: 'texto', max: 500 },
    { nome: 'valor_anterior', rotulo: 'Valor anterior', tipo: 'textoLongo', max: 4000, somenteLeitura: true },
  ],
  unicos: [['request_id']],
  escopo: escopoDoColaborador,
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const agora = new Date().toISOString();
      if (atual) {
        for (const k of ['acao_id', 'roteiro_item_id', 'colaborador_id', 'request_id']) {
          if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Este campo não se altera.'; return; }
        }
        const concluidoAntes = atual.concluido === true || atual.concluido === 1;
        for (const k of SO_SERVIDOR) fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        const e = erroAlterarExecucao({ concluido: concluidoAntes, veEquipa: veEquipa(pode), motivo: vazio(final.motivo_correcao) ? null : String(final.motivo_correcao) });
        if (e) { erros.motivo_correcao = e; return; }
        if (concluidoAntes) {
          fixar('corrigido', true); fixar('corrigido_em', agora); fixar('corrigido_por_nome', usuario.nome ?? null);
          fixar('valor_anterior', valorAnteriorExecucao(atual as never));
        } else if (verdadeiro(final.concluido)) {
          const item = servicos.store.todos('itens_roteiro_acao').find((r) => r.id === atual.roteiro_item_id && r.empresa_id === usuario.empresa_id);
          if (item) {
            const r = concluirPasso(item, { ...final, acao_id: atual.acao_id, colaborador_id: atual.colaborador_id }, servicos.store.todos('execucoes_roteiro_campo'), pontosAtividadeDa(servicos, usuario.empresa_id, String(atual.acao_id)));
            if ('erro' in r) { erros[r.campo] = r.erro; return; }
            const ac = servicos.store.todos('acoes_campo').find((x) => x.id === atual.acao_id && x.empresa_id === usuario.empresa_id);
            fixar('pontos_ganhos', pontuacaoLigada(ac) ? r.pontos : 0); fixar('resposta', r.resposta);
          }
          fixar('concluido_em', agora);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let acao = null; let pessoa = null;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { acao = null; }
      if (!acao) { erros.acao_id = 'Ação inexistente.'; return; }
      if (final.colaborador_id) {
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      }
      const item = servicos.store.todos('itens_roteiro_acao').find((r) => r.id === final.roteiro_item_id && !r.arquivado && r.empresa_id === usuario.empresa_id);
      if (!item || String(item.acao_id) !== String(final.acao_id) || !passoVisivel(textos(item.publico), pessoa ? String(pessoa.funcao ?? '') : null)) { erros.roteiro_item_id = 'Atividade não encontrada nesta ação.'; return; }
      const repetido = servicos.store.todos('execucoes_roteiro_campo').some((x) => x.acao_id === final.acao_id && x.roteiro_item_id === final.roteiro_item_id && (x.colaborador_id ?? null) === (final.colaborador_id ?? null));
      if (repetido) { erros.roteiro_item_id = 'Este passo já foi registado para esta pessoa; atualize o registo existente.'; return; }
      for (const k of SO_SERVIDOR) fixar(k, k === 'pontos_ganhos' ? 0 : k === 'corrigido' ? false : null);
      fixar('pessoa_nome', pessoa ? String(pessoa.nome ?? '') : usuario.nome ?? null);
      fixar('roteiro_titulo', String(item.titulo ?? ''));
      fixar('iniciado_em', agora);
      if (verdadeiro(final.concluido)) {
        const r = concluirPasso(item, final, servicos.store.todos('execucoes_roteiro_campo'), pontosAtividadeDa(servicos, usuario.empresa_id, String(final.acao_id)));
        if ('erro' in r) { erros[r.campo] = r.erro; return; }
        fixar('pontos_ganhos', pontuacaoLigada(acao) ? r.pontos : 0); fixar('resposta', r.resposta);
        fixar('concluido_em', agora);
      }
      fixar('motivo_correcao', null);
    },
    // Passo concluído pela primeira vez → pontos do item entram no ranking (idempotente por execução; correções não repetem).
    // Com todos os passos visíveis à pessoa concluídos, entra também o bónus do roteiro completo (uma só vez por ação e pessoa).
    depois({ acao, registro, atual, usuario, servicos }) {
      if (acao !== 'criar' && acao !== 'editar') return;
      const agora = registro.concluido === true || registro.concluido === 1;
      const antes = !!atual && (atual.concluido === true || atual.concluido === 1);
      const pontos = Number(registro.pontos_ganhos ?? 0);
      if (!agora || antes || vazio(registro.colaborador_id)) return;
      const lancar = (d: Registo, chave: string) => servicos.registros.criar(usuario, 'eventos_performance_campo', { ...d, chave_idempotencia: chave }, {
        porServico: true,
        definir: { colaborador_id: registro.colaborador_id, acao_id: registro.acao_id, origem_id: String(registro.id) },
      });
      try {
        if (!pontuacaoLigada(servicos.store.todos('acoes_campo').find((x) => x.id === registro.acao_id && x.empresa_id === registro.empresa_id))) return;
        if (pontos > 0) lancar({ tipo: 'PASSO_ROTEIRO', pontos, motivo: String(registro.roteiro_titulo ?? '') }, `ROTEIRO:${registro.id}`);
        const colab = String(registro.colaborador_id); const acaoId = String(registro.acao_id);
        const pessoa = servicos.store.todos('colaboradores').find((c) => c.id === colab);
        const visiveis = servicos.store.todos('itens_roteiro_acao').filter((i) => !i.arquivado && i.empresa_id === registro.empresa_id && i.acao_id === acaoId && passoVisivel(textos(i.publico), pessoa ? String(pessoa.funcao ?? '') : null)).map((i) => String(i.id));
        const feitos = new Set(servicos.store.todos('execucoes_roteiro_campo').filter((x) => !x.arquivado && x.acao_id === acaoId && x.colaborador_id === colab && verdadeiro(x.concluido)).map((x) => String(x.roteiro_item_id)));
        const bonus = bonusRoteiroCompleto(regrasDaEmpresa(servicos, String(registro.empresa_id)), acaoId);
        if (bonus > 0 && roteiroCompleto(visiveis, feitos)) lancar({ tipo: 'OPERACAO_ROTEIRO_COMPLETO', pontos: bonus, motivo: 'Roteiro completo' }, `roteiro_completo:${acaoId}:${colab}`);
      } catch { /* o ranking é auxiliar: nunca impede o passo */ }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um passo executado não se arquiva.'); },
  },
});
