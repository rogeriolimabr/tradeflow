import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { erroTransicao, evidenciaEmFalta, lerGps, lerTiposEvidencia, missaoEditavelPeloPromotor, missaoVisivelAoPromotor, tiposFinais } from '../missoes.ts';

const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('EM_EXECUCAO', 'Em execução', 'azul'), op('EVIDENCIA_ENVIADA', 'Evidência enviada', 'azul'), op('EM_VALIDACAO', 'Em validação', 'roxo'), op('CONCLUIDA', 'Concluída', 'verde'), op('CORRECAO_SOLICITADA', 'Correção solicitada', 'vermelho')];
const PUBLICOS = [op('TODOS', 'Toda a equipa', 'cinza'), op('PROMOTOR', 'Promotores', 'azul'), op('SUPERVISOR', 'Supervisores', 'roxo')];
// Campos que o promotor muda ao executar; tudo o resto fica como está.
const DO_PROMOTOR = ['status', 'evidencia_url', 'evidencia_tipo', 'evidencia_descricao', 'evidencia_gps', 'evidencia_quantidade'];
const SO_SERVIDOR = ['validada_por', 'data_validacao'];
const hoje = () => new Date().toISOString().slice(0, 10);

/**
 * Missão diária (réplica de MissaoDiaria do Base44): a supervisão cria; o promotor inicia e envia a evidência exigida;
 * a supervisão aprova ou pede correção (com texto). Quem validou e quando vêm só do servidor.
 */
export const missoesDiarias = definirRecurso({
  nome: 'missoes_diarias',
  rotulo: 'Missões diárias',
  singular: 'Missão diária',
  icone: 'checklist',
  campoTitulo: 'titulo',
  ordemPadrao: '-data',
  descricao: 'Missões do dia para a equipa de campo, com evidência exigida e validação da supervisão.',
  campos: [
    { nome: 'data', rotulo: 'Data', tipo: 'data', lista: true, filtro: true },
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 1000 },
    { nome: 'foco', rotulo: 'Foco', tipo: 'texto', max: 60 },
    { nome: 'publico', rotulo: 'Público', tipo: 'enum', opcoes: PUBLICOS, padrao: 'TODOS', filtro: true },
    { nome: 'promotor_id', rotulo: 'Promotor atribuído', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'loja_nome', rotulo: 'Loja (contexto)', tipo: 'texto', max: 120 },
    { nome: 'exige_evidencia', rotulo: 'Exige evidência', tipo: 'booleano', padrao: true },
    { nome: 'evidencia_tipos', rotulo: 'Tipos de evidência aceites', tipo: 'textoLongo', padrao: '["FOTO"]', ajuda: 'Lista: FOTO, ANTES_DEPOIS, GPS, QUANTIDADE, CHECKLIST, COMENTARIO, DOCUMENTO, OUTRO.' },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'evidencia_url', rotulo: 'Evidência (URL)', tipo: 'texto', max: 500 },
    { nome: 'evidencia_tipo', rotulo: 'Tipo de evidência enviada', tipo: 'texto', max: 30, somenteLeitura: true },
    { nome: 'evidencia_descricao', rotulo: 'Descrição da evidência', tipo: 'texto', max: 1000 },
    { nome: 'evidencia_gps', rotulo: 'GPS da evidência', tipo: 'textoLongo', ajuda: '{"lat":…,"lng":…}' },
    { nome: 'evidencia_quantidade', rotulo: 'Quantidade reportada', tipo: 'numero', min: 0 },
    { nome: 'feedback_validador', rotulo: 'Feedback do validador', tipo: 'texto', max: 1000 },
    { nome: 'validada_por', rotulo: 'Validada por', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'data_validacao', rotulo: 'Data de validação', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || missaoVisivelAoPromotor(r as Record<string, unknown>, usuario.colaborador_id), // tipo-unknown: registo genérico do núcleo
  distribuicoes: [{ titulo: 'Missões por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_validar', rotulo: 'Missões por validar', teste: (r) => r.status === 'EM_VALIDACAO' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode }) {
      const equipa = veEquipa(pode);
      const tipos = lerTiposEvidencia(final.evidencia_tipos);
      if (!tipos) { erros.evidencia_tipos = 'Tipos de evidência inválidos.'; return; }
      const normalizarTipos = () => { const t = JSON.stringify(tiposFinais(final.exige_evidencia !== false, tipos)); valores.evidencia_tipos = t; final.evidencia_tipos = t; };
      if (!atual) { // criação: só a supervisão (matriz); nasce PENDENTE, sem evidência nem validação
        if (!equipa) { erros.titulo = 'Só a supervisão cria missões.'; return; }
        if (vazio(final.titulo) || String(final.titulo).trim() === '') { erros.titulo = 'Título obrigatório.'; return; }
        valores.titulo = String(final.titulo).trim(); final.titulo = valores.titulo;
        if (vazio(final.data)) { valores.data = hoje(); final.data = valores.data; }
        for (const k of [...DO_PROMOTOR, ...SO_SERVIDOR, 'feedback_validador']) { valores[k] = null; final[k] = null; }
        valores.status = 'PENDENTE'; final.status = 'PENDENTE';
        normalizarTipos();
        return;
      }
      // edição
      for (const k of SO_SERVIDOR) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
      if (!equipa) {
        if (!missaoEditavelPeloPromotor(atual as Record<string, unknown>, usuario.colaborador_id)) { erros.status = 'Esta missão é de outro promotor.'; return; } // tipo-unknown: registo genérico do núcleo
        for (const k of Object.keys(valores)) if (!DO_PROMOTOR.includes(k)) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
        for (const k of ['feedback_validador']) { valores[k] = atual[k] ?? null; final[k] = valores[k]; }
      }
      const de = String(atual.status); const para = String(final.status);
      const e = erroTransicao(de, para, equipa);
      if (e) { erros.status = e; return; }
      const gps = lerGps(final.evidencia_gps);
      if (gps === undefined) { erros.evidencia_gps = 'GPS inválido.'; return; }
      if (gps) { valores.evidencia_gps = JSON.stringify(gps); final.evidencia_gps = valores.evidencia_gps; }
      if (para === 'EM_VALIDACAO' && de !== 'EM_VALIDACAO') {
        const falta = evidenciaEmFalta(tipos, { url: final.evidencia_url, gps, quantidade: final.evidencia_quantidade });
        if (falta) { erros.status = falta; return; }
        valores.evidencia_tipo = tipos[0]; final.evidencia_tipo = tipos[0];
      }
      if (para === 'CONCLUIDA' && de !== 'CONCLUIDA') {
        Object.assign(valores, { validada_por: usuario.id, data_validacao: new Date().toISOString() }); Object.assign(final, valores);
      }
      if (para === 'CORRECAO_SOLICITADA' && de !== 'CORRECAO_SOLICITADA') {
        if (vazio(final.feedback_validador) || String(final.feedback_validador).trim() === '') { erros.feedback_validador = 'Diga que correção é necessária.'; return; }
        valores.validada_por = usuario.id; final.validada_por = usuario.id;
      }
      if (equipa && 'evidencia_tipos' in valores) normalizarTipos();
    },
  },
});
