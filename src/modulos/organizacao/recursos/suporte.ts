import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import type { Valor } from '../../../nucleo/tipos.ts';
import { vazio } from '../../../nucleo/texto.ts';

/** A equipa de suporte (quem pode arquivar o recurso: admin e gestor) trata os pedidos; os outros só abrem e acompanham os seus. */
const ehEquipa = (pode: (acao: string, recurso: string) => boolean, recurso: string) => pode('arquivar', recurso);
const URGENCIAS = [op('CRITICA', 'Crítica', 'vermelho'), op('ALTA', 'Alta', 'roxo'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')];
/** Campos que só a equipa altera (o solicitante não muda o estado nem a resolução do seu pedido). */
const SO_EQUIPA_TICKET = ['status', 'urgencia', 'acao_recomendada', 'observacao_interna', 'resolvido_por', 'resolvido_em', 'tempo_resolucao_horas'] as const;
const SO_EQUIPA_DIF = ['status', 'prioridade', 'analise_ia', 'solucao_sugerida', 'transcricao_audio', 'observacao', 'resolvido_em'] as const;

/** Horas inteiras entre duas datas ISO (regra do AdminSuporte: Math.round). */
export function horasEntre(inicio: string, fim: string): number {
  return Math.max(0, Math.round((Date.parse(fim) - Date.parse(inicio)) / 3600000));
}

/** Pedido de ajuda (SupportTicket / AdminSuporte): qualquer utilizador abre; a equipa trata e resolve. */
export const pedidosSuporte = definirRecurso({
  nome: 'pedidos_suporte',
  rotulo: 'Suporte',
  singular: 'Pedido de suporte',
  icone: 'documento',
  campoTitulo: 'mensagem',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de ajuda dos utilizadores, com urgência, plano de ação e tempo de resolução.',
  campos: [
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'texto', obrigatorio: true, max: 1000, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 1000 },
    { nome: 'tela_origem', rotulo: 'Ecrã onde pediu ajuda', tipo: 'texto', max: 200 },
    { nome: 'erro_mensagem', rotulo: 'Erro reportado', tipo: 'texto', max: 1000 },
    { nome: 'print_url', rotulo: 'Print do ecrã', tipo: 'imagem' },
    { nome: 'usuario_nome', rotulo: 'Quem pediu', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'usuario_id', rotulo: 'ID de quem pediu', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'urgencia', rotulo: 'Urgência', tipo: 'enum', opcoes: URGENCIAS, padrao: 'MEDIA', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('aberto', 'Aberto', 'amarelo'), op('em_analise', 'Em análise', 'azul'), op('resolvido', 'Resolvido', 'verde'), op('fechado', 'Fechado', 'cinza')], padrao: 'aberto', lista: true, filtro: true },
    { nome: 'acao_recomendada', rotulo: 'O que fazer (plano de ação)', tipo: 'textoLongo', secao: 'Tratamento' },
    { nome: 'observacao_interna', rotulo: 'Observação interna', tipo: 'textoLongo', secao: 'Tratamento' },
    { nome: 'resolvido_por', rotulo: 'Resolvido por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Tratamento' },
    { nome: 'resolvido_em', rotulo: 'Resolvido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Tratamento' },
    { nome: 'tempo_resolucao_horas', rotulo: 'Tempo de resolução (horas)', tipo: 'inteiro', min: 0, somenteLeitura: true, secao: 'Tratamento' },
  ],
  // A equipa vê todos; os outros só os que abriram.
  escopo: (registro, { usuario, pode }) => ehEquipa(pode, 'pedidos_suporte') || registro.usuario_id === usuario.id,
  pendencias: [{ chave: 'por_tratar', rotulo: 'Pedidos por tratar', teste: (r) => r.status === 'aberto' || r.status === 'em_analise' }],
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }, { titulo: 'Pedidos por urgência', campo: 'urgencia' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode }) {
      const equipa = ehEquipa(pode, 'pedidos_suporte');
      if (!atual) {
        // Quem pediu vem da sessão; o pedido nasce aberto e sem resolução.
        for (const [k, v] of Object.entries({ usuario_id: usuario.id, usuario_nome: usuario.nome, status: 'aberto', resolvido_por: null, resolvido_em: null, tempo_resolucao_horas: null })) { valores[k] = v; final[k] = v; }
        if (!equipa) { valores.urgencia = 'MEDIA'; final.urgencia = 'MEDIA'; valores.acao_recomendada = null; final.acao_recomendada = null; valores.observacao_interna = null; final.observacao_interna = null; }
        return;
      }
      valores.usuario_id = atual.usuario_id; final.usuario_id = atual.usuario_id;
      valores.usuario_nome = atual.usuario_nome; final.usuario_nome = atual.usuario_nome;
      if (!equipa) {
        for (const k of SO_EQUIPA_TICKET) if (k in valores && valores[k] !== atual[k]) erros[k] = 'Só a equipa de suporte altera o tratamento do pedido.';
        return;
      }
      // Resolver: o servidor carimba quem, quando e quanto tempo levou (não se confia no que vem do cliente).
      const resolve = final.status === 'resolvido' || final.status === 'fechado';
      for (const k of ['resolvido_por', 'resolvido_em', 'tempo_resolucao_horas'] as const) { valores[k] = atual[k]; final[k] = atual[k]; }
      if (resolve && vazio(atual.resolvido_em)) {
        const agora = new Date().toISOString();
        const campos = { resolvido_por: usuario.nome, resolvido_em: agora, tempo_resolucao_horas: horasEntre(String(atual.criado_em), agora) };
        for (const [k, v] of Object.entries(campos)) { valores[k] = v; final[k] = v; }
      } else if (!resolve) {
        for (const k of ['resolvido_por', 'resolvido_em', 'tempo_resolucao_horas'] as const) { valores[k] = null; final[k] = null; }
      }
    },
  },
});

/** Dificuldade do utilizador (DificuldadeUsuario / PainelDificuldades): o utilizador relata; a equipa analisa e resolve. */
export const dificuldadesUsuario = definirRecurso({
  nome: 'dificuldades_usuario',
  rotulo: 'Dificuldades dos utilizadores',
  singular: 'Dificuldade',
  icone: 'documento',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Problemas que os utilizadores relatam (texto, foto ou áudio), com análise e solução.',
  campos: [
    { nome: 'titulo', rotulo: 'Título resumido', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'modulo', rotulo: 'Módulo afetado', tipo: 'enum', opcoes: [['CHECK_DIARIO', 'Check diário'], ['MISSAO_DIARIA', 'Missão diária'], ['ROTEIRO', 'Roteiro'], ['PORTAL_CLIENTE', 'Portal do cliente'], ['ACESSO_CONTA', 'Acesso à conta'], ['IMPORTACAO', 'Importação'], ['PAGAMENTO', 'Pagamento'], ['OUTRO', 'Outro']].map(([v, r]) => op(v as string, r as string)), padrao: 'OUTRO', lista: true, filtro: true },
    { nome: 'texto_usuario', rotulo: 'Texto do utilizador', tipo: 'textoLongo', max: 3000 },
    { nome: 'foto_url', rotulo: 'Foto / screenshot', tipo: 'imagem' },
    { nome: 'audio_url', rotulo: 'Áudio (URL)', tipo: 'texto', max: 500 },
    { nome: 'user_nome', rotulo: 'Quem reportou', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'user_id', rotulo: 'ID de quem reportou', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'user_email', rotulo: 'E-mail', tipo: 'texto', max: 200 },
    { nome: 'user_telefone', rotulo: 'Telefone', tipo: 'texto', max: 40 },
    { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'enum', opcoes: [op('CRITICA', 'Crítica', 'vermelho'), op('ALTA', 'Alta', 'roxo'), op('MEDIA', 'Média', 'amarelo'), op('BAIXA', 'Baixa', 'cinza')], padrao: 'MEDIA', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('EM_ANALISE', 'Em análise', 'azul'), op('RESOLVIDO', 'Resolvido', 'verde'), op('IGNORADO', 'Ignorado', 'cinza')], padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'descricao', rotulo: 'Descrição do problema (admin)', tipo: 'textoLongo', secao: 'Análise' },
    { nome: 'transcricao_audio', rotulo: 'Transcrição do áudio', tipo: 'textoLongo', secao: 'Análise' },
    { nome: 'analise_ia', rotulo: 'Análise da IA', tipo: 'textoLongo', max: 5000, secao: 'Análise' },
    { nome: 'solucao_sugerida', rotulo: 'Solução sugerida', tipo: 'textoLongo', max: 5000, secao: 'Análise' },
    { nome: 'observacao', rotulo: 'Observação interna', tipo: 'textoLongo', secao: 'Análise' },
    { nome: 'resolvido_em', rotulo: 'Resolvido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Análise' },
  ],
  escopo: (registro, { usuario, pode }) => ehEquipa(pode, 'dificuldades_usuario') || registro.user_id === usuario.id,
  pendencias: [{ chave: 'por_analisar', rotulo: 'Dificuldades por tratar', teste: (r) => r.status === 'PENDENTE' || r.status === 'EM_ANALISE' }],
  distribuicoes: [{ titulo: 'Dificuldades por estado', campo: 'status' }, { titulo: 'Dificuldades por módulo', campo: 'modulo' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode }) {
      const equipa = ehEquipa(pode, 'dificuldades_usuario');
      if (!atual) {
        const base: Record<string, Valor> = { user_id: usuario.id, user_nome: usuario.nome, status: 'PENDENTE', resolvido_em: null };
        if (!equipa) Object.assign(base, { prioridade: 'MEDIA', descricao: null, analise_ia: null, solucao_sugerida: null, transcricao_audio: null, observacao: null });
        for (const [k, v] of Object.entries(base)) { valores[k] = v; final[k] = v; }
        return;
      }
      valores.user_id = atual.user_id; final.user_id = atual.user_id;
      valores.user_nome = atual.user_nome; final.user_nome = atual.user_nome;
      if (!equipa) {
        for (const k of SO_EQUIPA_DIF) if (k in valores && valores[k] !== atual[k]) erros[k] = 'Só a equipa analisa e resolve a dificuldade.';
        return;
      }
      // Resolvido carimba a hora do servidor; qualquer outro estado limpa-a (como mudarStatus do Base44).
      const r = final.status === 'RESOLVIDO' ? (vazio(atual.resolvido_em) ? new Date().toISOString() : atual.resolvido_em) : null;
      valores.resolvido_em = r; final.resolvido_em = r;
    },
  },
});
