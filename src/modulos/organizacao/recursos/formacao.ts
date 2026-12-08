import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin, pode } from '../../../nucleo/permissoes.ts';

/** Nota mínima para passar o quiz (RespostaQuiz do Base44: "7/10 ou mais" = 70 %). */
export const NOTA_MINIMA_QUIZ = 70;
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem caracteres ambíguos (I, O, 0, 1)

/** Extrai o ID do vídeo de um link do YouTube (watch?v=, youtu.be/, embed/, shorts/); null se não for YouTube. */
export function extrairYoutubeId(url: string): string | null {
  const m = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/.exec(url.trim());
  return m?.[1] ?? null;
}

/** Score em % (inteiro) e aprovação (≥ 70 %). */
export function pontuarQuiz(acertos: number, total: number): { score: number; aprovado: boolean } {
  const score = Math.round((acertos / total) * 100);
  return { score, aprovado: score >= NOTA_MINIMA_QUIZ };
}

/** Código de verificação TF-AAAA-XXXX-XXXX (8 caracteres aleatórios sem ambíguos). */
export function gerarCodigoCertificado(ano: number): string {
  const b = new Uint8Array(8);
  globalThis.crypto.getRandomValues(b);
  const c = Array.from(b, (x) => ALFABETO[x % ALFABETO.length]).join('');
  return `TF-${ano}-${c.slice(0, 4)}-${c.slice(4)}`;
}

/** Biblioteca de treinamentos (vídeos do YouTube): só o admin cria e altera; os colaboradores leem. */
export const treinamentos = definirRecurso({
  nome: 'treinamentos',
  rotulo: 'Treinamentos',
  singular: 'Treinamento',
  icone: 'documento',
  campoTitulo: 'titulo',
  ordemPadrao: 'semana',
  descricao: 'Biblioteca de vídeos de formação, por semana do currículo, público e segmento.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true, max: 200, lista: true },
    { nome: 'youtube_url', rotulo: 'Link do YouTube', tipo: 'texto', obrigatorio: true, max: 300 },
    { nome: 'youtube_id', rotulo: 'ID do vídeo (automático)', tipo: 'texto', somenteLeitura: true, max: 11 },
    { nome: 'tema', rotulo: 'Tema', tipo: 'texto', max: 100, lista: true, filtro: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo' },
    { nome: 'carga_horaria', rotulo: 'Duração', tipo: 'texto', max: 40 },
    { nome: 'publico', rotulo: 'Público-alvo', tipo: 'enum', opcoes: [op('TODOS', 'Todos'), op('PROMOTOR', 'Promotores'), op('SUPERVISOR', 'Supervisores')], padrao: 'TODOS', lista: true, filtro: true },
    { nome: 'segmento', rotulo: 'Segmento', tipo: 'enum', opcoes: ['GERAL', 'SUPERMERCADO', 'BEBIDAS', 'TELECOM', 'FARMACIA', 'ELETRONICA', 'COSMETICA', 'LOGISTICA', 'IDIOMAS', 'OUTRO'].map((v) => op(v, v.toLowerCase())), padrao: 'GERAL', filtro: true },
    { nome: 'semana', rotulo: 'Semana do currículo (1–52)', tipo: 'inteiro', min: 1, max: 52, lista: true, filtro: true },
    { nome: 'idioma', rotulo: 'Idioma (cursos de línguas)', tipo: 'texto', max: 10 },
    { nome: 'oficial', rotulo: 'Vídeo oficial do YouTube', tipo: 'booleano', padrao: true },
    { nome: 'expira_em', rotulo: 'Expira em', tipo: 'data' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza')], padrao: 'ATIVO', lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ valores, final, erros }) {
      const id = vazio(final.youtube_url) ? null : extrairYoutubeId(String(final.youtube_url));
      if (!vazio(final.youtube_url) && !id) erros.youtube_url = 'Use um link válido do YouTube.';
      valores.youtube_id = id; final.youtube_id = id;
    },
  },
});

/**
 * Resultado do quiz (RespostaQuiz): o colaborador regista acertos e total; o servidor calcula o score
 * e a aprovação (≥ 70 %), carimba quem respondeu e a data. Não se corrige depois.
 */
export const respostasQuiz = definirRecurso({
  nome: 'respostas_quiz',
  rotulo: 'Resultados dos quizzes',
  singular: 'Resultado do quiz',
  icone: 'documento',
  campoTitulo: 'nome_pessoa',
  ordemPadrao: '-data',
  descricao: 'Resultado de cada quiz de treinamento: acertos, score e aprovação.',
  campos: [
    { nome: 'treinamento_id', rotulo: 'Treinamento', tipo: 'ref', ref: 'treinamentos', obrigatorio: true, filtro: true },
    { nome: 'usuario_id', rotulo: 'Utilizador', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'nome_pessoa', rotulo: 'Nome', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'tipo_pessoa', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('PROMOTOR', 'Promotor'), op('SUPERVISOR', 'Supervisor')], somenteLeitura: true, padrao: 'PROMOTOR', filtro: true },
    { nome: 'acertos', rotulo: 'Acertos', tipo: 'inteiro', min: 0, max: 100, obrigatorio: true, lista: true },
    { nome: 'total', rotulo: 'Perguntas', tipo: 'inteiro', min: 1, max: 100, obrigatorio: true },
    { nome: 'score', rotulo: 'Score (%)', tipo: 'inteiro', somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'aprovado', rotulo: 'Aprovado', tipo: 'booleano', somenteLeitura: true, padrao: false, lista: true, filtro: true },
    { nome: 'data', rotulo: 'Data', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'descricao', rotulo: 'Observação', tipo: 'texto', max: 1000 },
  ],
  distribuicoes: [{ titulo: 'Resultados', campo: 'aprovado' }],
  // Gestão e supervisão veem tudo; cada colaborador só os seus.
  escopo: (registro, { usuario, pode: p }) => p('editar', 'respostas_quiz') || registro.usuario_id === usuario.id,
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) { erros.acertos = 'O resultado de um quiz não se altera.'; return; }
      const t = vazio(final.treinamento_id) ? null : servicos.store.obter('treinamentos', String(final.treinamento_id));
      if (!t) erros.treinamento_id = 'Treinamento inexistente.';
      else if (t.status !== 'ATIVO') erros.treinamento_id = 'Este treinamento está inativo.';
      const acertos = Number(final.acertos); const total = Number(final.total);
      if (acertos > total) erros.acertos = 'Os acertos não podem passar o total de perguntas.';
      set('usuario_id', String(usuario.id));
      set('nome_pessoa', String(usuario.nome ?? ''));
      set('tipo_pessoa', pode(usuario, 'editar', 'respostas_quiz') ? 'SUPERVISOR' : 'PROMOTOR');
      set('data', new Date().toISOString().slice(0, 10));
      if (Number.isFinite(acertos) && Number.isFinite(total) && total > 0 && acertos <= total) {
        const r = pontuarQuiz(acertos, total);
        set('score', r.score); set('aprovado', r.aprovado);
      }
    },
  },
});

/**
 * Certificado (CertificadoCurso): emitido pelo admin só para um quiz aprovado, uma vez por resultado, com código único
 * gerado pelo servidor. Revogar exige motivo e não se desfaz; o resto do certificado não se altera.
 */
export const certificadosCurso = definirRecurso({
  nome: 'certificados_curso',
  rotulo: 'Certificados',
  singular: 'Certificado',
  icone: 'documento',
  campoTitulo: 'codigo_unico',
  ordemPadrao: '-data_emissao',
  descricao: 'Certificados de formação, com código de verificação único e possibilidade de revogação.',
  campos: [
    { nome: 'codigo_unico', rotulo: 'Código de verificação', tipo: 'texto', somenteLeitura: true, max: 20, lista: true },
    { nome: 'resposta_quiz_id', rotulo: 'Resultado do quiz', tipo: 'ref', ref: 'respostas_quiz', obrigatorio: true },
    { nome: 'treinamento_id', rotulo: 'Treinamento', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'curso_titulo', rotulo: 'Treinamento (título)', tipo: 'texto', somenteLeitura: true, max: 200, lista: true },
    { nome: 'usuario_id', rotulo: 'Utilizador', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'usuario_nome', rotulo: 'Nome', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'acertos', rotulo: 'Acertos', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'total', rotulo: 'Perguntas', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'score', rotulo: 'Score (%)', tipo: 'inteiro', somenteLeitura: true },
    { nome: 'data_conclusao', rotulo: 'Concluído em', tipo: 'data', somenteLeitura: true },
    { nome: 'data_emissao', rotulo: 'Emitido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('VALIDO', 'Válido', 'verde'), op('REVOGADO', 'Revogado', 'vermelho')], padrao: 'VALIDO', lista: true, filtro: true },
    { nome: 'valido', rotulo: 'Válido', tipo: 'booleano', somenteLeitura: true, padrao: true },
    { nome: 'revogado_em', rotulo: 'Revogado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'revogado_por', rotulo: 'Revogado por', tipo: 'texto', somenteLeitura: true, max: 64 },
    { nome: 'revogado_por_nome', rotulo: 'Revogado por (nome)', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'motivo', rotulo: 'Motivo da revogação', tipo: 'texto', max: 500 },
  ],
  unicos: [['codigo_unico']],
  unicosGlobais: true,
  escopo: (registro, { usuario, pode: p }) => p('editar', 'certificados_curso') || registro.usuario_id === usuario.id,
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (!ehAdmin(usuario)) { erros.estado = 'Só o admin emite e revoga certificados.'; return; }
      if (atual) {
        if ('resposta_quiz_id' in valores && valores.resposta_quiz_id !== atual.resposta_quiz_id) { erros.resposta_quiz_id = 'O resultado do certificado não muda.'; set('resposta_quiz_id', String(atual.resposta_quiz_id)); }
        set('codigo_unico', String(atual.codigo_unico));
        if (atual.estado === 'REVOGADO') { if (final.estado !== 'REVOGADO') erros.estado = 'Um certificado revogado não volta a ser válido.'; set('estado', 'REVOGADO'); return; }
        if (final.estado === 'REVOGADO') {
          if (vazio(final.motivo)) erros.motivo = 'Indique o motivo da revogação.';
          set('valido', false); set('revogado_em', new Date().toISOString()); set('revogado_por', String(usuario.id)); set('revogado_por_nome', String(usuario.nome ?? ''));
        }
        return;
      }
      set('estado', 'VALIDO'); set('valido', true);
      const r = vazio(final.resposta_quiz_id) ? null : servicos.store.obter('respostas_quiz', String(final.resposta_quiz_id));
      if (!r) { erros.resposta_quiz_id = 'Resultado do quiz inexistente.'; return; }
      if (!r.aprovado) { erros.resposta_quiz_id = 'Só se certifica um quiz aprovado.'; return; }
      const t = servicos.store.obter('treinamentos', String(r.treinamento_id));
      set('treinamento_id', String(r.treinamento_id)); set('curso_titulo', String(t?.titulo ?? ''));
      set('usuario_id', String(r.usuario_id)); set('usuario_nome', String(r.nome_pessoa ?? ''));
      set('acertos', Number(r.acertos)); set('total', Number(r.total)); set('score', Number(r.score));
      set('data_conclusao', String(r.data ?? '')); set('data_emissao', new Date().toISOString());
      const usados = new Set(servicos.store.todos('certificados_curso').map((c) => String(c.codigo_unico)));
      let codigo = gerarCodigoCertificado(new Date().getFullYear());
      while (usados.has(codigo)) codigo = gerarCodigoCertificado(new Date().getFullYear());
      set('codigo_unico', codigo);
    },
  },
});
