import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

export const ESTADOS_PROMOTORA = ['PENDENTE', 'APROVADA', 'REJEITADA', 'SUSPENSA'] as const;
/** Trocas de estado permitidas (aprovarPromotora: aprovar, rejeitar, suspender, reativar). */
export const TRANSICOES: Record<string, readonly string[]> = {
  PENDENTE: ['APROVADA', 'REJEITADA'],
  APROVADA: ['SUSPENSA'],
  SUSPENSA: ['APROVADA'],
  REJEITADA: [],
};

/** Um link serve para inscrever só se estiver ativo e dentro do prazo (validarTokenPromotora). */
// tipo-unknown: o valor vem de uma linha da base, sem tipo fixo
export function linkValido(link: { ativo: unknown; expira_em?: unknown }, agora: Date = new Date()): { valido: boolean; motivo?: string } {
  if (link.ativo === false || link.ativo === 0) return { valido: false, motivo: 'Token inválido ou revogado' };
  if (!vazio(link.expira_em) && new Date(String(link.expira_em)) < agora) return { valido: false, motivo: 'Link expirado' };
  return { valido: true };
}

/** 32 bytes aleatórios em hexadecimal (crypto da plataforma, sem importar node:). */
const tokenAleatorio = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
const entradaHistorico = (acao: string, descricao: string, quem: string) => ({ acao, descricao, user_nome: quem, data: new Date().toISOString() });
// tipo-unknown: o histórico guardado é texto livre que pode estar corrompido
function juntarHistorico(atual: unknown, nova: ReturnType<typeof entradaHistorico>): string {
  // tipo-unknown: JSON lido do texto guardado
  let lista: unknown[] = [];
  // tipo-unknown: resultado de JSON.parse
  const ler = (): unknown => { try { return JSON.parse(String(atual ?? '[]')); } catch { return []; } };
  const p = ler();
  if (Array.isArray(p)) lista = p;
  return JSON.stringify([...lista, nova]);
}
const ACAO_HISTORICO: Record<string, string> = { APROVADA: 'APROVACAO', REJEITADA: 'REJEICAO', SUSPENSA: 'SUSPENSAO' };

/** Link público de inscrição de promotoras (gerarLinkPromotora): token aleatório do servidor, fixo; só a gestão. */
export const linksPromotora = definirRecurso({
  nome: 'links_promotora',
  rotulo: 'Links de inscrição de promotoras',
  singular: 'Link de inscrição',
  icone: 'pessoas',
  campoTitulo: 'acao_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Links públicos para as promotoras se inscreverem, com prazo e revogação.',
  campos: [
    { nome: 'acao_nome', rotulo: 'Ação ligada ao link (opcional)', tipo: 'texto', max: 200, lista: true },
    { nome: 'token', rotulo: 'Token do link', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'dataHora', lista: true },
    { nome: 'ativo', rotulo: 'Link ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'criado_por_nome', rotulo: 'Criado por', tipo: 'texto', somenteLeitura: true, max: 120 },
  ],
  unicos: [['token']],
  regras: {
    antesDeGravar({ atual, valores, final, usuario }) {
      const fixar = (k: string, v: string) => { valores[k] = v; final[k] = v; };
      if (atual) { fixar('token', String(atual.token)); fixar('criado_por_nome', String(atual.criado_por_nome ?? '')); }
      else { fixar('token', tokenAleatorio()); fixar('criado_por_nome', usuario.nome ?? ''); }
    },
  },
});

/** Promotora inscrita (Promotora): nasce PENDENTE; aprovação, rejeição, suspensão e reativação seguem as trocas permitidas. */
export const promotoras = definirRecurso({
  nome: 'promotoras',
  rotulo: 'Promotoras',
  singular: 'Promotora',
  icone: 'pessoa',
  campoTitulo: 'nome_completo',
  ordemPadrao: '-criado_em',
  descricao: 'Inscrições de promotoras, aprovação pela gestão e histórico de auditoria.',
  campos: [
    { nome: 'nome_completo', rotulo: 'Nome completo', tipo: 'texto', obrigatorio: true, max: 200, lista: true, busca: true },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'texto', obrigatorio: true, max: 40, lista: true, busca: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 200, busca: true },
    { nome: 'data_nascimento', rotulo: 'Data de nascimento', tipo: 'data' },
    { nome: 'genero', rotulo: 'Género', tipo: 'enum', opcoes: [op('F', 'Feminino'), op('M', 'Masculino'), op('OUTRO', 'Outro')] },
    { nome: 'provincia', rotulo: 'Província de atuação', tipo: 'texto', max: 80, filtro: true },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 80 },
    { nome: 'area_actuacao', rotulo: 'Zona de atuação habitual', tipo: 'texto', max: 120 },
    { nome: 'disponibilidade', rotulo: 'Disponibilidade (SEG, TER… separados por vírgula)', tipo: 'texto', max: 120 },
    { nome: 'experiencia', rotulo: 'Experiência anterior', tipo: 'textoLongo', max: 2000 },
    { nome: 'trabalhos_anteriores', rotulo: 'Trabalhos anteriores', tipo: 'textoLongo', max: 2000 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADA', 'Aprovada', 'verde'), op('REJEITADA', 'Rejeitada', 'vermelho'), op('SUSPENSA', 'Suspensa', 'cinza')], padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'cliente_vinculado_id', rotulo: 'Cliente a que fica ligada (obrigatório ao aprovar)', tipo: 'ref', ref: 'empresas', lista: true, filtro: true, secao: 'Aprovação' },
    { nome: 'motivo_rejeicao', rotulo: 'Motivo da rejeição', tipo: 'textoLongo', max: 500, secao: 'Aprovação' },
    { nome: 'aprovado_por_nome', rotulo: 'Decidido por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Aprovação' },
    { nome: 'data_aprovacao', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Aprovação' },
    { nome: 'data_inscricao', rotulo: 'Inscrita em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'link_id', rotulo: 'Link de origem', tipo: 'ref', ref: 'links_promotora', somenteLeitura: true, secao: 'Origem' },
    { nome: 'acao_origem_nome', rotulo: 'Ação de origem', tipo: 'texto', somenteLeitura: true, max: 200, secao: 'Origem' },
    { nome: 'observacoes', rotulo: 'Observações internas', tipo: 'textoLongo', max: 2000 },
    { nome: 'historico', rotulo: 'Histórico de auditoria (JSON)', tipo: 'textoLongo', somenteLeitura: true, max: 30000, oculto: true },
  ],
  unicos: [['telefone'], ['email']],
  pendencias: [{ chave: 'por_aprovar', rotulo: 'Inscrições por aprovar', teste: (r) => r.status === 'PENDENTE' }],
  distribuicoes: [{ titulo: 'Promotoras por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      const quem = usuario.nome ?? '';
      if (!vazio(final.email)) fixar('email', String(final.email).trim().toLowerCase());
      if (!atual) {
        // Inscrição: sempre pendente, sem carimbos de decisão.
        for (const k of ['aprovado_por_nome', 'data_aprovacao', 'motivo_rejeicao', 'cliente_vinculado_id', 'link_id', 'acao_origem_nome']) fixar(k, null);
        fixar('status', 'PENDENTE'); fixar('data_inscricao', new Date().toISOString());
        fixar('historico', juntarHistorico(null, entradaHistorico('INSCRICAO', 'Inscrição registada', quem)));
        return;
      }
      for (const k of ['data_inscricao', 'link_id', 'acao_origem_nome', 'aprovado_por_nome', 'data_aprovacao'] as const) fixar(k, (atual[k] as string | null) ?? null);
      const anterior = String(atual.status);
      const novo = String(final.status);
      if (novo === anterior) { fixar('historico', String(atual.historico ?? '[]')); return; }
      if (!(TRANSICOES[anterior] ?? []).includes(novo)) { erros.status = `Não se passa de ${anterior} para ${novo}.`; return; }
      if (novo === 'APROVADA' && anterior === 'PENDENTE' && vazio(final.cliente_vinculado_id)) erros.cliente_vinculado_id = 'Escolha o cliente a que a promotora fica ligada.';
      if (novo === 'REJEITADA' && vazio(final.motivo_rejeicao)) erros.motivo_rejeicao = 'Indique o motivo da rejeição.';
      if (novo === 'APROVADA' && anterior === 'PENDENTE') fixar('motivo_rejeicao', null);
      if (anterior === 'PENDENTE') { fixar('aprovado_por_nome', quem); fixar('data_aprovacao', new Date().toISOString()); }
      const acao = anterior === 'SUSPENSA' ? 'REATIVACAO' : (ACAO_HISTORICO[novo] ?? 'ATUALIZACAO');
      fixar('historico', juntarHistorico(atual.historico, entradaHistorico(acao, `${anterior} → ${novo}`, quem)));
    },
  },
});
