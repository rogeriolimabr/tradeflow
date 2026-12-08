import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

/** Acertos mínimos para ser liberado (NOTA_MINIMA da página AtaDiariaMelhorias; nunca mais que o total de perguntas). */
export const NOTA_MINIMA_ATA = 3;
const LETRAS = ['A', 'B', 'C', 'D'] as const;

/** Correção do quiz (regra pura): respostas "A,C,B"; todas têm de estar respondidas; liberado com ≥ min(3, total) acertos. */
export function corrigirQuiz(corretas: readonly string[], respostas: string): { acertos: number; total: number; aprovado: boolean } | { erro: string } {
  const dadas = respostas.split(',').map((s) => s.trim().toUpperCase()).filter((s) => s !== '');
  if (corretas.length === 0) return { erro: 'Esta ata não tem perguntas.' };
  if (dadas.length !== corretas.length || dadas.some((d) => !(LETRAS as readonly string[]).includes(d))) return { erro: 'Responda a todas as perguntas antes de submeter.' };
  const acertos = dadas.filter((d, i) => d === corretas[i]).length;
  return { acertos, total: corretas.length, aprovado: acertos >= Math.min(NOTA_MINIMA_ATA, corretas.length) };
}

/** Ata diária (AtaMelhoria): uma por dia e empresa; só o admin cria e altera, os colaboradores da empresa leem. */
export const atasMelhorias = definirRecurso({
  nome: 'atas_melhorias',
  rotulo: 'Ata diária de melhorias',
  singular: 'Ata diária',
  icone: 'documento',
  campoTitulo: 'titulo',
  ordemPadrao: '-data',
  descricao: 'Resumo diário das melhorias; o colaborador assina e responde ao quiz para ser liberado.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', obrigatorio: true, lista: true, filtro: true },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'conteudo', rotulo: 'Resumo', tipo: 'textoLongo' },
    { nome: 'melhorias', rotulo: 'Melhorias (uma por linha: título | categoria | descrição)', tipo: 'textoLongo' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVA', 'Ativa', 'verde'), op('EXPIRADA', 'Expirada', 'cinza')], padrao: 'ATIVA', lista: true, filtro: true },
  ],
  unicos: [['data']],
});

/** Perguntas do quiz da ata; só o admin as vê (a resposta certa nunca chega ao colaborador). */
export const ataPerguntas = definirRecurso({
  nome: 'ata_perguntas',
  rotulo: 'Perguntas da ata',
  singular: 'Pergunta da ata',
  icone: 'documento',
  campoTitulo: 'enunciado',
  ordemPadrao: 'ordem',
  descricao: 'Perguntas de escolha múltipla (2 a 4 opções) do quiz de cada ata.',
  campos: [
    { nome: 'ata_id', rotulo: 'Ata', tipo: 'ref', ref: 'atas_melhorias', obrigatorio: true, filtro: true },
    { nome: 'ordem', rotulo: 'Ordem', tipo: 'inteiro', min: 1, max: 20, padrao: 1, lista: true },
    { nome: 'enunciado', rotulo: 'Pergunta', tipo: 'texto', obrigatorio: true, max: 300, lista: true },
    { nome: 'opcao_a', rotulo: 'Opção A', tipo: 'texto', obrigatorio: true, max: 200 },
    { nome: 'opcao_b', rotulo: 'Opção B', tipo: 'texto', obrigatorio: true, max: 200 },
    { nome: 'opcao_c', rotulo: 'Opção C', tipo: 'texto', max: 200 },
    { nome: 'opcao_d', rotulo: 'Opção D', tipo: 'texto', max: 200 },
    { nome: 'resposta_correta', rotulo: 'Resposta certa', tipo: 'enum', opcoes: LETRAS.map((l) => op(l, l, 'cinza')), obrigatorio: true },
    { nome: 'explicacao', rotulo: 'Explicação', tipo: 'texto', max: 500 },
  ],
  unicos: [['ata_id', 'ordem']],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos }) {
      if (atual && 'ata_id' in valores && valores.ata_id !== atual.ata_id) erros.ata_id = 'A ata da pergunta não muda.';
      const letra = String(final.resposta_correta ?? '');
      if (letra && vazio(final[`opcao_${letra.toLowerCase()}`])) erros.resposta_correta = 'A resposta certa tem de ser uma opção preenchida.';
      if (!vazio(final.opcao_d) && vazio(final.opcao_c)) erros.opcao_c = 'Preencha a opção C antes da D.';
      if (!vazio(final.ata_id) && !servicos.store.obter('atas_melhorias', String(final.ata_id))) erros.ata_id = 'Ata inexistente.';
    },
  },
});

/**
 * Assinatura e quiz (AssinaturaAta): o colaborador assina e responde; o servidor corrige.
 * Liberado fica liberado; reprovado pode tentar de novo (tentativas + 1). Só a ata ATIVA aceita assinaturas.
 */
export const ataAssinaturas = definirRecurso({
  nome: 'ata_assinaturas',
  rotulo: 'Assinaturas da ata',
  singular: 'Assinatura da ata',
  icone: 'documento',
  campoTitulo: 'user_nome',
  ordemPadrao: '-data_assinatura',
  descricao: 'Quem assinou a ata do dia, com o resultado do quiz (liberado ou reprovado).',
  campos: [
    { nome: 'ata_id', rotulo: 'Ata', tipo: 'ref', ref: 'atas_melhorias', obrigatorio: true, filtro: true },
    { nome: 'ata_data', rotulo: 'Data da ata', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'user_nome', rotulo: 'Nome', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'assinatura_url', rotulo: 'Assinatura', tipo: 'imagem', obrigatorio: true },
    { nome: 'respostas', rotulo: 'Respostas (ex.: A,C,B,A,D)', tipo: 'texto', obrigatorio: true, max: 80 },
    { nome: 'quiz_acertos', rotulo: 'Acertos', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'quiz_total', rotulo: 'Perguntas', tipo: 'inteiro', somenteLeitura: true, padrao: 0 },
    { nome: 'quiz_aprovado', rotulo: 'Aprovado', tipo: 'booleano', somenteLeitura: true, padrao: false },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('LIBERADO', 'Liberado', 'verde'), op('REPROVADO', 'Reprovado', 'vermelho')], somenteLeitura: true, padrao: 'REPROVADO', lista: true, filtro: true },
    { nome: 'tentativas', rotulo: 'Tentativas', tipo: 'inteiro', somenteLeitura: true, padrao: 1 },
    { nome: 'data_assinatura', rotulo: 'Assinado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'data_liberacao', rotulo: 'Liberado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  unicos: [['ata_id', 'user_id']],
  // Quem gere a ata vê todas as da empresa; os outros só a sua.
  escopo: (registro, { usuario, pode }) => pode('arquivar', 'ata_assinaturas') || registro.user_id === usuario.id,
  distribuicoes: [{ titulo: 'Assinaturas por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual && 'ata_id' in valores && valores.ata_id !== atual.ata_id) erros.ata_id = 'A ata não muda.';
      const ata = vazio(final.ata_id) ? null : servicos.store.obter('atas_melhorias', String(final.ata_id));
      if (!ata) { erros.ata_id = erros.ata_id ?? 'Ata inexistente.'; return; }
      if (atual?.status === 'LIBERADO') { erros.status = 'Já está liberado nesta ata; não é preciso assinar de novo.'; return; }
      if (ata.status !== 'ATIVA') erros.ata_id = 'Esta ata já expirou.';
      // Quem assina é sempre quem está autenticado.
      set('user_id', atual ? String(atual.user_id) : String(usuario.id));
      set('user_nome', atual ? String(atual.user_nome ?? '') : String(usuario.nome ?? ''));
      set('ata_data', String(ata.data));
      // O servidor corrige o quiz com as respostas certas (que o colaborador nunca vê).
      const corretas = servicos.store.todos('ata_perguntas')
        .filter((p) => p.ata_id === ata.id && !p.arquivado)
        .sort((a, b) => Number(a.ordem) - Number(b.ordem))
        .map((p) => String(p.resposta_correta));
      const nota = corrigirQuiz(corretas, String(final.respostas ?? ''));
      if ('erro' in nota) { erros.respostas = nota.erro; return; }
      const agora = new Date().toISOString();
      set('quiz_acertos', nota.acertos); set('quiz_total', nota.total); set('quiz_aprovado', nota.aprovado);
      set('status', nota.aprovado ? 'LIBERADO' : 'REPROVADO');
      set('tentativas', atual ? Number(atual.tentativas || 0) + 1 : 1);
      set('data_assinatura', String(atual?.data_assinatura ?? agora));
      set('data_liberacao', nota.aprovado ? agora : null);
    },
  },
});
