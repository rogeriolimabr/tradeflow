// Regras puras da consolidação de pontos duplicados (réplica de consolidarPontosDuplicados do Base44).
// Não lê nem grava nada, nunca apaga: devolve o que marcar. O oficial é o registo mais antigo.

export interface AtaDup { id: string; user_id?: string | null; data?: string | null; criado_em?: string | null; observacao?: string | null;
  hora_entrada?: string | null; hora_saida?: string | null; user_nome?: string | null }
export interface PontoEletronicoDup { id: string; nome_pessoa?: string | null; data?: string | null; criado_em?: string | null; descricao?: string | null;
  hora_entrada?: string | null; hora_saida?: string | null }

export interface ResultadoConsolidacao {
  atas: { id: string; observacao: string; status: 'FECHADO_AUTO'; fechado_auto: true; saida_nao_registada: true }[];
  pontos: { id: string; descricao: string }[];
  espelhos: { id: string; hora_entrada: string; hora_saida?: string }[];
  registos_apagados: 0;
}

const porIdade = <T extends { criado_em?: string | null }>(a: T[]): T[] =>
  [...a].sort((x, y) => String(x.criado_em ?? '').localeCompare(String(y.criado_em ?? '')));

function agrupar<T>(itens: T[], chave: (i: T) => string | null): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const i of itens) { const k = chave(i); if (!k) continue; (m.get(k) ?? m.set(k, []).get(k)!).push(i); }
  return m;
}

export function consolidarPontosDuplicados(entrada: { atas: AtaDup[]; pontos: PontoEletronicoDup[]; agora: string }): ResultadoConsolidacao {
  const res: ResultadoConsolidacao = { atas: [], pontos: [], espelhos: [], registos_apagados: 0 };
  const marca = (id: string) => `[CONSOLIDADO p/ ${id} em ${entrada.agora}] `;

  const atasPorDia = agrupar(entrada.atas, (a) => (a.user_id && a.data ? `${a.user_id}|${a.data}` : null));
  const oficiais: AtaDup[] = [];
  for (const grupo of atasPorDia.values()) {
    const [oficial, ...resto] = porIdade(grupo);
    if (!oficial) continue;
    oficiais.push(oficial);
    for (const d of resto) {
      res.atas.push({ id: d.id, observacao: (marca(oficial.id) + (d.observacao ?? '')).slice(0, 500), status: 'FECHADO_AUTO', fechado_auto: true, saida_nao_registada: true });
    }
  }

  const pontosPorDia = agrupar(entrada.pontos, (p) => (p.nome_pessoa && p.data ? `${p.nome_pessoa}|${p.data}` : null));
  for (const grupo of pontosPorDia.values()) {
    const [oficial, ...resto] = porIdade(grupo);
    if (!oficial) continue;
    for (const d of resto) res.pontos.push({ id: d.id, descricao: (marca(oficial.id) + (d.descricao ?? '')).slice(0, 1000) });
  }

  // Espelho: a hora oficial da presença passa para o ponto eletrónico do mesmo dia (cartão e histórico mostram a mesma hora).
  for (const o of oficiais) {
    if (!o.hora_entrada || !o.user_nome) continue;
    for (const pe of pontosPorDia.get(`${o.user_nome}|${o.data}`) ?? []) {
      if (pe.hora_entrada !== o.hora_entrada || pe.hora_saida !== (o.hora_saida || pe.hora_saida)) {
        res.espelhos.push({ id: pe.id, hora_entrada: o.hora_entrada, ...(o.hora_saida ? { hora_saida: o.hora_saida } : {}) });
      }
    }
  }
  return res;
}
