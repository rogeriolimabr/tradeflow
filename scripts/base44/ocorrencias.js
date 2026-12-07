// Ocorrências do TradeFlow (Base44) → campo/ocorrencias. Uma aberta por loja + produto + tipo:
// as repetidas em aberto entram como DUPLICADA (arquivadas, a apontar para a original). Nada se perde.
import { isoBase44, numeroOuNulo, textoOuNulo, dataOuNula } from './registos.js';

const TIPO = { RUPTURA: 'RUPTURA', VALIDADE: 'VALIDADE', STOCK: 'STOCK', PRECO: 'PRECO', ATRASO: 'ATRASO', MATERIAL: 'MATERIAL_POP', MATERIAL_POP_FALTA: 'MATERIAL_POP', OUTRO_PROBLEMA_LOJA: 'PROBLEMA_LOJA', OUTRO: 'OUTRO' };
const PRIORIDADES = ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE', 'CRITICA'];
const FECHADAS = ['ENCERRADA', 'DUPLICADA'];
const urlFoto = (v) => (typeof v === 'string' && /^(https:\/\/|mp\/)/.test(v.trim()) ? v.trim() : null);
/** "Ruptura Total: PRODUTO X" → "PRODUTO X" */
const produtoDoTitulo = (t) => String(t ?? '').split(':').slice(1).join(':').trim() || null;

export function importarOcorrencias({ store, gravar, ligacoes, ocorrencias, empresas }) {
  const abertas = new Map(store.todos('ocorrencias').filter((o) => !o.arquivado && !FECHADAS.includes(o.status) && o.loja_id && o.produto_id)
    .map((o) => [`${o.loja_id}|${o.produto_id}|${o.tipo}`, o.id]));
  const idDe = new Map();
  const ordem = [...ocorrencias].sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));
  const produtoDe = (empresa, o) => {
    const porId = o.produto_id && store.obter('produtos', o.produto_id);
    if (porId && porId.empresa_id === empresa) return porId;
    return ligacoes.produto(empresa, o.produto ?? produtoDoTitulo(o.titulo), null);
  };

  for (const o of ordem) {
    const antes = gravar.anterior('Ocorrencia', o.id);
    if (antes) { if (antes.registro_id) idDe.set(o.id, antes.registro_id); continue; }
    const colab = ligacoes.pessoa(o.cliente_id, o.colaborador_id, o.colaborador_nome);
    const empresa = empresas.has(o.cliente_id) ? o.cliente_id : (colab ? ligacoes.empresaDaPessoa(colab) : null);
    if (!empresa) {
      gravar.origem('Ocorrencia', o.id, { situacao: 'NAO_IMPORTADO', motivo: 'Sem empresa reconhecida.', dados: o });
      continue;
    }
    const loja = ligacoes.loja(empresa, o.loja_id, o.loja_nome);
    const produto = produtoDe(empresa, o);
    const tipo = TIPO[o.tipo] ?? 'OUTRO';
    const chave = loja && produto ? `${loja.id}|${produto.id}|${tipo}` : null;
    let status = o.status;
    let duplicadoDe = o.duplicado_de ? idDe.get(o.duplicado_de) ?? null : null;
    if (!FECHADAS.includes(status) && chave && abertas.has(chave)) { status = 'DUPLICADA'; duplicadoDe = abertas.get(chave); }
    const fechadaEm = status === 'ENCERRADA' ? isoBase44(o.data_conclusao ?? o.data_resolucao ?? o.updated_date) : null;
    const r = gravar.inserir('ocorrencias', {
      id: o.id,
      empresa_id: empresa,
      titulo: String(textoOuNulo(o.titulo) ?? 'Ocorrência').slice(0, 200),
      tipo,
      prioridade: PRIORIDADES.includes(o.prioridade) ? o.prioridade : 'MEDIA',
      status,
      origem: o.origem === 'SISTEMA' ? 'SISTEMA' : 'CAMPO',
      descricao: textoOuNulo(o.descricao),
      loja_id: loja?.id ?? null,
      produto_id: produto?.id ?? null,
      produto_descricao: produto ? null : textoOuNulo(o.produto) ?? produtoDoTitulo(o.titulo),
      visita_id: o.visita_id && store.obter('visitas', o.visita_id) ? o.visita_id : null,
      colaborador_id: colab,
      responsavel_id: ligacoes.pessoa(empresa, o.responsavel_id, o.responsavel_nome ?? o.responsavel),
      data_ocorrencia: dataOuNula(String(o.data_ocorrencia ?? '').slice(0, 10)) ?? String(o.created_date).slice(0, 10),
      prazo: o.prazo ? isoBase44(o.prazo) : null,
      contador: Math.max(1, Math.round(numeroOuNulo(o.contador) ?? 1)),
      ultima_em: textoOuNulo(o.ultima_hora) && /^\d{4}-/.test(o.ultima_hora) ? isoBase44(o.ultima_hora) : null,
      foto: urlFoto(o.foto_url),
      evidencia: urlFoto(o.evidencia_final_url ?? o.evidencia_url),
      evidencia_descricao: textoOuNulo(o.evidencia_descricao),
      comentario_gestor: textoOuNulo(o.gestor_comentario),
      concluida_em: fechadaEm,
      duplicado_de: status === 'DUPLICADA' ? duplicadoDe : null,
      arquivado: status === 'DUPLICADA',
      client_id: null,
    }, { entidade: 'Ocorrencia', origemId: o.id, dados: o, criadoEm: isoBase44(o.created_date) });
    idDe.set(o.id, r.id);
    if (chave && !FECHADAS.includes(status)) abertas.set(chave, r.id);
  }

}
