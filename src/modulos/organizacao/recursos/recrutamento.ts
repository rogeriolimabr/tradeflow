import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

export const IDADE_MINIMA = 18;
export const JUSTIFICACAO_MIN = 12;
export const JUSTIFICACAO_MAX = 250;
/** Decisões humanas sobre uma candidatura concluída (decidirCandidatoWFCR). */
export const ESTADOS_DECIDIVEIS = ['APROVADO', 'BANCO_RESERVA', 'DESCARTADO'] as const;

/** Idade completa em anos na data dada (regra idadeBloqueia: menos de 18 anos não se cadastra). */
export function idadeEmAnos(nascimento: string, hoje: Date = new Date()): number {
  const n = new Date(`${nascimento}T00:00:00Z`);
  let idade = hoje.getUTCFullYear() - n.getUTCFullYear();
  const antes = hoje.getUTCMonth() < n.getUTCMonth() || (hoje.getUTCMonth() === n.getUTCMonth() && hoje.getUTCDate() < n.getUTCDate());
  if (antes) idade -= 1;
  return idade;
}

const codigo = () => crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

/** Processo de recrutamento (ProcessoRecrutamento): só a gestão; o código do link público é gerado pelo servidor e não muda. */
export const processosRecrutamento = definirRecurso({
  nome: 'processos_recrutamento',
  rotulo: 'Processos de recrutamento',
  singular: 'Processo de recrutamento',
  icone: 'pessoas',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Processos de recrutamento com vagas, prazo de candidatura e link público.',
  campos: [
    { nome: 'titulo', rotulo: 'Título do processo', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 2000 },
    { nome: 'tema_apresentacao', rotulo: 'Tema e instruções da apresentação', tipo: 'textoLongo', max: 2000 },
    { nome: 'perguntas_ia', rotulo: 'Perguntas para o vídeo (JSON)', tipo: 'textoLongo', max: 5000 },
    { nome: 'data_inicio', rotulo: 'Data de início', tipo: 'data', lista: true },
    { nome: 'data_fim', rotulo: 'Data limite de candidatura', tipo: 'data', lista: true },
    { nome: 'vagas_disponiveis', rotulo: 'Vagas disponíveis', tipo: 'inteiro', min: 0, max: 100000, padrao: 1, lista: true },
    { nome: 'vagas_preenchidas', rotulo: 'Vagas preenchidas', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'link_externo_codigo', rotulo: 'Código do link público', tipo: 'texto', somenteLeitura: true, max: 40 },
    { nome: 'ativo', rotulo: 'Processo ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'criado_por_nome', rotulo: 'Criado por', tipo: 'texto', somenteLeitura: true, max: 120 },
  ],
  unicos: [['link_externo_codigo']],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario }) {
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        fixar('link_externo_codigo', String(atual.link_externo_codigo)); fixar('criado_por_nome', String(atual.criado_por_nome ?? ''));
        fixar('vagas_preenchidas', Number(atual.vagas_preenchidas) || 0);
      } else {
        fixar('link_externo_codigo', codigo()); fixar('criado_por_nome', usuario.nome ?? ''); fixar('vagas_preenchidas', 0);
      }
      if (!vazio(final.data_inicio) && !vazio(final.data_fim) && String(final.data_fim) < String(final.data_inicio)) erros.data_fim = 'O prazo de candidatura não pode ser antes do início.';
      if (Number(final.vagas_preenchidas) > Number(final.vagas_disponiveis ?? 0)) erros.vagas_disponiveis = 'Há mais vagas preenchidas do que vagas disponíveis.';
    },
  },
});

/** Candidatura (CandidatoWFCR): protocolo e estado inicial do servidor; decisão com justificação e carimbo de quem decidiu. */
export const candidatos = definirRecurso({
  nome: 'candidatos',
  rotulo: 'Candidaturas',
  singular: 'Candidatura',
  icone: 'pessoas',
  campoTitulo: 'nome_completo',
  ordemPadrao: '-criado_em',
  descricao: 'Candidaturas a recrutamento com protocolo, estado e decisão justificada.',
  campos: [
    { nome: 'processo_id', rotulo: 'Processo', tipo: 'ref', ref: 'processos_recrutamento', filtro: true },
    { nome: 'protocolo', rotulo: 'Protocolo', tipo: 'texto', somenteLeitura: true, max: 30, lista: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'nome_completo', rotulo: 'Nome completo', tipo: 'texto', max: 200, lista: true },
    { nome: 'telefone', rotulo: 'Telefone/WhatsApp', tipo: 'texto', max: 40 },
    { nome: 'data_nascimento', rotulo: 'Data de nascimento', tipo: 'data' },
    { nome: 'provincia_morada', rotulo: 'Província onde mora', tipo: 'texto', max: 80 },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 80 },
    { nome: 'bairro', rotulo: 'Bairro', tipo: 'texto', max: 80 },
    { nome: 'escolaridade', rotulo: 'Escolaridade', tipo: 'enum', opcoes: ['PRIMARIO', 'PRIMEIRO_CICLO', 'DECIMA_SEGUNDA', 'TECNICO_MEDIO', 'LICENCIATURA_FREQUENCIA', 'LICENCIATURA', 'OUTRO'].map((v) => op(v, v.replaceAll('_', ' ').toLowerCase())) },
    { nome: 'funcoes_interesse', rotulo: 'Funções de interesse (separadas por vírgula)', tipo: 'texto', max: 200 },
    { nome: 'cadastro_concluido', rotulo: 'Cadastro concluído', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'pontuacao_total', rotulo: 'Pontuação total (0-100)', tipo: 'inteiro', min: 0, max: 100, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('NOVO', 'Novo', 'azul'), op('EM_ANALISE', 'Em análise', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('BANCO_RESERVA', 'Banco de reserva', 'roxo'), op('CONTRATADO', 'Contratado', 'verde'), op('DESCARTADO', 'Descartado', 'cinza'), op('PRECISA_ATENCAO', 'Precisa de atenção', 'vermelho'), op('EXPIRADO', 'Expirado', 'cinza'), op('SUBSTITUIDO', 'Substituído', 'cinza')], padrao: 'NOVO', lista: true, filtro: true },
    { nome: 'estado_visto', rotulo: 'Estado visto ao abrir a ficha', tipo: 'texto', max: 30, oculto: true, secao: 'Decisão' },
    { nome: 'justificacao_decisao', rotulo: 'Justificação da decisão (12–250 caracteres)', tipo: 'textoLongo', max: 250, secao: 'Decisão' },
    { nome: 'decidido_por', rotulo: 'Decidido por', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Decisão' },
    { nome: 'decidido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Decisão' },
    { nome: 'motivo_desativacao', rotulo: 'Motivo da desativação (expirado/substituído)', tipo: 'texto', max: 300, secao: 'Decisão' },
    { nome: 'data_desativacao', rotulo: 'Data da desativação', tipo: 'dataHora', somenteLeitura: true, secao: 'Decisão' },
  ],
  unicos: [['protocolo']],
  pendencias: [{ chave: 'por_decidir', rotulo: 'Candidaturas por decidir', teste: (r) => r.cadastro_concluido === true && (r.status === 'NOVO' || r.status === 'EM_ANALISE' || r.status === 'PRECISA_ATENCAO') }],
  distribuicoes: [{ titulo: 'Candidaturas por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      // Idade mínima recusada no servidor.
      if (!vazio(final.data_nascimento) && idadeEmAnos(String(final.data_nascimento)) < IDADE_MINIMA) erros.data_nascimento = `É preciso ter pelo menos ${IDADE_MINIMA} anos para se cadastrar.`;
      const visto = vazio(final.estado_visto) ? '' : String(final.estado_visto);
      fixar('estado_visto', null);
      if (!atual) {
        const ano = new Date().getUTCFullYear();
        fixar('protocolo', `WFCR-${ano}-${String(Date.now()).slice(-5)}`);
        for (const [k, v] of Object.entries({ status: 'NOVO', cadastro_concluido: false, pontuacao_total: null, decidido_por: null, decidido_em: null, justificacao_decisao: null, motivo_desativacao: null, data_desativacao: null })) fixar(k, v);
        return;
      }
      fixar('protocolo', String(atual.protocolo));
      fixar('cadastro_concluido', atual.cadastro_concluido === true);
      fixar('pontuacao_total', (atual.pontuacao_total as number | null) ?? null);
      for (const k of ['decidido_por', 'decidido_em', 'data_desativacao'] as const) fixar(k, (atual[k] as string | null) ?? null);
      const anterior = String(atual.status);
      const novo = String(final.status);
      if (novo === anterior) { fixar('justificacao_decisao', (atual.justificacao_decisao as string | null) ?? null); return; }
      // Trocas de estado (decidirCandidatoWFCR).
      if (visto && visto !== anterior) { erros.status = 'O estado da candidatura mudou entretanto.'; return; }
      if ((ESTADOS_DECIDIVEIS as readonly string[]).includes(novo)) {
        if (atual.cadastro_concluido !== true) erros.status = 'A candidatura ainda não está concluída.';
        const j = vazio(final.justificacao_decisao) ? '' : String(final.justificacao_decisao).trim();
        if (j.length < JUSTIFICACAO_MIN || j.length > JUSTIFICACAO_MAX) erros.justificacao_decisao = `A justificação deve ter entre ${JUSTIFICACAO_MIN} e ${JUSTIFICACAO_MAX} caracteres.`;
        fixar('justificacao_decisao', j);
        fixar('decidido_por', usuario.nome ?? ''); fixar('decidido_em', new Date().toISOString());
      } else if (novo === 'CONTRATADO') {
        if (anterior !== 'APROVADO') erros.status = 'Só se contrata uma candidatura aprovada.';
        fixar('justificacao_decisao', (atual.justificacao_decisao as string | null) ?? null);
      } else if (novo === 'EXPIRADO' || novo === 'SUBSTITUIDO') {
        if (vazio(final.motivo_desativacao)) erros.motivo_desativacao = 'Indique o motivo da desativação.';
        fixar('data_desativacao', new Date().toISOString());
        fixar('justificacao_decisao', (atual.justificacao_decisao as string | null) ?? null);
      } else fixar('justificacao_decisao', (atual.justificacao_decisao as string | null) ?? null);
    },
  },
});
