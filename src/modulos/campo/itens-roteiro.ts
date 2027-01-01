// Regras puras dos passos do roteiro da ação (réplica de RoteiroItem e execucaoCampo do Base44). Não lê nem grava nada.

export const CAMPOS_PASSO = ['CONCLUSAO', 'TEXTO', 'TEXTO_LONGO', 'NUMERO', 'MOEDA', 'OPCAO', 'MULTIPLA', 'SIM_NAO', 'DATA'] as const;
export type CampoPasso = (typeof CAMPOS_PASSO)[number];

/** Lista de textos guardada em JSON (opções, público): limpa, sem vazios nem repetidos; null se não for uma lista de textos. */
export function listaDeTextosJson(v: string | null | undefined, max = 50): string[] | null {
  if (v == null || String(v).trim() === '') return [];
  let p: unknown; // tipo-unknown: JSON de entrada
  try { p = JSON.parse(String(v)); } catch { return null; }
  if (!Array.isArray(p) || p.some((x) => typeof x !== 'string')) return null;
  const l = [...new Set((p as string[]).map((x) => x.trim().slice(0, 120)).filter(Boolean))];
  return l.length > max ? null : l;
}

/** Tipo de resposta do passo: o campo_tipo; OPCAO/MULTIPLA sem opções caem para texto longo; sem campo, deriva do tipo. */
export function campoDoPasso(item: { campo_tipo?: string | null; tipo?: string | null; opcoes?: readonly string[] | null }): string {
  const direto = (item.campo_tipo ?? '').toUpperCase();
  const opcoes = item.opcoes ?? [];
  if (direto) return (direto === 'OPCAO' || direto === 'MULTIPLA') && !opcoes.length ? 'TEXTO_LONGO' : direto;
  if (item.tipo === 'pergunta') return 'TEXTO';
  if (item.tipo === 'checklist') return opcoes.length ? 'MULTIPLA' : 'TEXTO_LONGO';
  return 'CONCLUSAO';
}

/** O passo é visível para a função: sem público, TODOS ou a função na lista. */
export function passoVisivel(publico: readonly string[] | null | undefined, funcao: string | null | undefined): boolean {
  const p = (publico ?? []).filter(Boolean);
  return p.length === 0 || p.includes('TODOS') || (!!funcao && p.includes(funcao));
}

export type RespostaPasso = { resposta?: string | null; resposta_opcao?: string | null; resposta_numero?: number | null; resposta_lista?: readonly string[] | null };

/** Valida a resposta ao concluir o passo, pelo tipo do campo (mesmas mensagens do Base44). null = válida. */
export function erroRespostaPasso(item: { campo_tipo?: string | null; tipo?: string | null; opcoes?: readonly string[] | null; obrigatorio?: boolean }, r: RespostaPasso): string | null {
  const opcoes = item.opcoes ?? [];
  const obrig = !!item.obrigatorio;
  const campo = campoDoPasso(item);
  const texto = (r.resposta ?? '').trim();
  const opcao = (r.resposta_opcao ?? '').trim();
  const lista = r.resposta_lista ?? [];
  const numero = r.resposta_numero ?? null;
  if (campo === 'OPCAO') {
    if (!opcao && obrig) return 'Escolha uma opção para esta atividade.';
    if (opcao && opcoes.length && !opcoes.includes(opcao)) return 'Opção inválida.';
  } else if (campo === 'MULTIPLA') {
    if (!lista.length && obrig) return 'Marque pelo menos uma opção.';
    if (opcoes.length && lista.some((x) => !opcoes.includes(x))) return 'Opção inválida.';
  } else if (campo === 'NUMERO' || campo === 'MOEDA') {
    if (numero === null && obrig) return 'Informe um valor numérico.';
    if (numero !== null && numero < 0) return 'O valor não pode ser negativo.';
  } else if (campo === 'SIM_NAO') {
    if (!opcao && obrig) return 'Responda sim ou não.';
    if (opcao && !['SIM', 'NAO'].includes(opcao)) return 'Resposta inválida.';
  } else if (campo === 'DATA') {
    if (!texto && obrig) return 'Informe a data.';
    if (texto && Number.isNaN(new Date(texto).getTime())) return 'Data inválida.';
  } else if ((campo === 'TEXTO' || campo === 'TEXTO_LONGO') && !texto && obrig) return 'Preencha a resposta desta atividade.';
  return null;
}

/** Pontos do passo ao concluir: os do item; se o item não tem (0 ou vazio), os da regra (`pontos_atividade`, Base44 `item.pontos || regra.pontos_atividade`); nunca negativos; zero se a ação não pontua. */
export function pontosDoPasso(pontosItem: number | null | undefined, pontuacaoAtiva = true, pontosAtividade = 0): number {
  return pontuacaoAtiva ? Math.max(0, Number(pontosItem ?? 0) || Number(pontosAtividade) || 0) : 0;
}

/** Evidência: se o passo a exige, tem de haver foto ou a pendência declarada (foto na fila / sem foto). */
export function erroEvidenciaPasso(o: { exigida: boolean; fotoId?: string | null; pendente?: string | null }): string | null {
  if (!o.exigida || (o.fotoId ?? '') || ['FOTO_NA_FILA', 'SEM_FOTO_DECLARADA'].includes(o.pendente ?? '')) return null;
  return 'Esta atividade exige uma foto de evidência. Tire a foto no cartão do passo e tente de novo.';
}


/** O roteiro está completo quando há passos visíveis à pessoa e todos estão concluídos por ela. */
export function roteiroCompleto(visiveis: readonly string[], feitos: ReadonlySet<string>): boolean {
  return visiveis.length > 0 && visiveis.every((id) => feitos.has(id));
}

const PREFIXO_PENDENCIAS = 'Passos obrigatórios por concluir:';
const LIMITE_PENDENCIAS = 1000;

/** O corpo é uma lista «título; título» só de passos conhecidos (títulos com «; » incluídos); se o texto foi cortado no limite, o fim pode ficar a meio de um título. */
function corpoDoServidor(corpo: string, titulos: readonly string[], cortado: boolean): boolean {
  // Percorre por posições, cada uma só uma vez (sem recursão exponencial com títulos repetidos).
  const unicos = [...new Set(titulos)];
  const porVisitar = [0];
  const vistas = new Set<number>();
  while (porVisitar.length > 0) {
    const p = porVisitar.pop() as number;
    if (vistas.has(p)) continue;
    vistas.add(p);
    if (p === corpo.length) return true;
    const resto = corpo.slice(p);
    for (const t of unicos) {
      if (resto === t || (cortado && `${t}; `.startsWith(resto))) return true;
      if (resto.startsWith(`${t}; `)) porVisitar.push(p + t.length + 2);
    }
  }
  return false;
}

/** Texto de pendências a gravar ao fechar a visita: o texto gerado pelo servidor refaz-se (ou limpa-se se já não há passos por concluir); o que a pessoa escreveu mantém-se. */
export function pendenciasAGravar(atual: string | null, gerado: string, titulos: readonly string[]): { alterar: boolean; texto: string | null } {
  // Só é «do servidor» se for exatamente prefixo + títulos de passos obrigatórios; qualquer acrescento da pessoa torna o texto dela.
  const conhecidos = titulos.map((t) => t.trim()).filter((t) => t !== '');
  const texto = atual === null ? '' : atual.trim();
  const doServidor = texto.startsWith(`${PREFIXO_PENDENCIAS} `)
    && corpoDoServidor(texto.slice(PREFIXO_PENDENCIAS.length + 1), conhecidos, texto.length >= LIMITE_PENDENCIAS - 1);
  if (atual !== null && texto !== '' && !doServidor) return { alterar: false, texto: atual };
  if (gerado === '') return { alterar: doServidor, texto: null };
  return { alterar: true, texto: gerado };
}

/** Pendências do roteiro ao fechar a visita da véspera: títulos dos passos obrigatórios por concluir (texto curto, ≤1000 como `pendencias_checkout`). */
export function pendenciasDoRoteiro(obrigatorios: ReadonlyArray<{ id: string; titulo: string }>, concluidos: ReadonlySet<string>): string {
  const em = obrigatorios.filter((i) => !concluidos.has(i.id)).map((i) => i.titulo.trim()).filter((t) => t !== '');
  if (em.length === 0) return '';
  return `${PREFIXO_PENDENCIAS} ${em.join('; ')}`.slice(0, LIMITE_PENDENCIAS);
}

export const ID_FEEDBACK_CONSUMIDOR = '__feedback_consumidor';
export const TITULO_FEEDBACK_CONSUMIDOR = 'Feedback do consumidor';
/** A ação exige pelo menos uma pesquisa do consumidor por dia (Acao.pesquisa_consumidor_obrigatoria do Base44). */
export function feedbackConsumidorObrigatorio(v: unknown): boolean { return v === true || v === 1; } // tipo-unknown: valor cru guardado na ação (booleano ou 0/1)
