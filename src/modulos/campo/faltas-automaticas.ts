// Regra pura da marcação automática de faltas (réplica de marcarFaltasAutomaticas do app TradeFlow do Base44).
// Decide, para um dia, que pontos AUTOMATICO criar: ATESTADO, FOLGA ou FALTA. Não lê nem grava nada.

export interface FichaPonto {
  id: string;
  nome_completo: string;
  funcao: string;
  colaborador_id?: string | null;
  user_id?: string | null;
  cliente_id?: string | null;
  cliente_nome?: string | null;
  status?: string | null;
  ponto_digital_ativo?: boolean | null;
}
export interface ColaboradorFolga {
  dia_folga_semana?: readonly number[] | null;
  folgas_extra?: readonly { data: string; motivo?: string | null }[] | null;
}
export interface PontoDoDia {
  tipo: string;
  ficha_id?: string | null;
  colaborador_id?: string | null;
  colaborador_nome?: string | null;
}
export interface AtestadoAprovado { id: string; ficha_id?: string | null; colaborador_id?: string | null; data_inicio: string; data_fim: string; motivo?: string | null }
export interface CheckDoDia {
  responsavel_id?: string | null; responsavel_nome?: string | null;
  repositor_id?: string | null; repositor?: string | null;
  supervisor_id?: string | null; supervisor?: string | null;
}

export interface EntradaFaltas {
  data: string;
  feriados: readonly string[];
  fichas: readonly FichaPonto[];
  colaboradores: Readonly<Record<string, ColaboradorFolga>>; // por colaborador_id ou user_id
  folgaPorCliente: Readonly<Record<string, readonly number[]>>;
  atestados: readonly AtestadoAprovado[];
  pontosDoDia: readonly PontoDoDia[];
  checksDoDia: readonly CheckDoDia[];
  visitasSupervisorNomes: readonly string[];
  merchandiserUserIds: readonly string[];
  visitasMerchandiserUserIds: readonly string[]; // Vis_Visita do dia não canceladas
}

export interface PontoAutomatico {
  ficha_id: string; colaborador_id: string; colaborador_nome: string; funcao: string;
  cliente_id: string | null; cliente_nome: string | null; data: string;
  tipo: 'ATESTADO' | 'FOLGA' | 'FALTA'; horas_trabalhadas: 0; origem: 'AUTOMATICO'; status: 'AUTOMATICO';
  observacao: string; atestado_id?: string;
}
export interface ResultadoFaltas {
  criar: PontoAutomatico[]; feriado: boolean;
  faltas: number; atestados: number; folgas: number; presentes: number; duplicados: number;
}

const NOME_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const FUNCOES_CAMPO = ['PROMOTOR', 'REPOSITOR', 'SUPERVISOR'];

/** Minúsculas, sem acentos, só letras/dígitos/espaço (norm do Base44). */
export function normNome(s: string | null | undefined): string {
  return (s ?? '').toLowerCase().trim()
    .replace(/[áàãâä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i')
    .replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u').replace(/ç/g, 'c')
    .replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ');
}

const diaDaSemana = (data: string): number => new Date(`${data}T12:00:00`).getDay();

/** Folga (isFolgaColaborador): pontual > semanal do colaborador (se tiver dias, não cai para o cliente) > folga coletiva do cliente. */
export function folgaDoDia(data: string, colab: ColaboradorFolga | null | undefined, folgaCliente: readonly number[] | null | undefined): { folga: boolean; motivo: string } {
  const pontual = colab?.folgas_extra?.find((f) => f?.data === data);
  if (pontual) return { folga: true, motivo: pontual.motivo || 'Folga pontual' };
  const dia = diaDaSemana(data);
  const semanal = colab?.dia_folga_semana;
  if (Array.isArray(semanal) && semanal.length > 0) {
    return semanal.includes(dia) ? { folga: true, motivo: 'Folga semanal do colaborador' } : { folga: false, motivo: '' };
  }
  if (folgaCliente && folgaCliente.includes(dia)) return { folga: true, motivo: `Folga coletiva (${NOME_DIA[dia]})` };
  return { folga: false, motivo: '' };
}

export function marcarFaltasAutomaticas(e: EntradaFaltas): ResultadoFaltas {
  const vazio: ResultadoFaltas = { criar: [], feriado: false, faltas: 0, atestados: 0, folgas: 0, presentes: 0, duplicados: 0 };
  if (e.feriados.includes(e.data)) return { ...vazio, feriado: true };

  const r: ResultadoFaltas = { ...vazio, criar: [] };
  const fichasComPonto = new Set(e.pontosDoDia.flatMap((p) => [p.ficha_id, p.colaborador_id]).filter((x): x is string => !!x));
  const merch = new Set(e.merchandiserUserIds);
  const visitasSup = new Set(e.visitasSupervisorNomes.map(normNome));

  for (const ficha of e.fichas) {
    if (ficha.status === 'INATIVO' || ficha.ponto_digital_ativo === false) continue;
    if (fichasComPonto.has(ficha.id)) { r.duplicados++; continue; }

    const colab = (ficha.colaborador_id && e.colaboradores[ficha.colaborador_id]) || (ficha.user_id && e.colaboradores[ficha.user_id]) || null;
    const folga = folgaDoDia(e.data, colab, ficha.cliente_id ? e.folgaPorCliente[ficha.cliente_id] : null);
    const atestado = e.atestados.find((a) => a.data_inicio <= e.data && a.data_fim >= e.data
      && (a.ficha_id === ficha.id || (!!ficha.colaborador_id && a.colaborador_id === ficha.colaborador_id)));

    const base = {
      ficha_id: ficha.id, colaborador_id: ficha.colaborador_id || ficha.id, colaborador_nome: ficha.nome_completo,
      funcao: ficha.funcao, cliente_id: ficha.cliente_id ?? null, cliente_nome: ficha.cliente_nome ?? null, data: e.data,
      horas_trabalhadas: 0 as const, origem: 'AUTOMATICO' as const, status: 'AUTOMATICO' as const,
    };

    if (atestado) {
      r.criar.push({ ...base, tipo: 'ATESTADO', atestado_id: atestado.id,
        observacao: `Atestado médico automático (${atestado.data_inicio} a ${atestado.data_fim}) — ${atestado.motivo || 'motivo não especificado'}` });
      r.atestados++; continue;
    }
    if (folga.folga) {
      r.criar.push({ ...base, tipo: 'FOLGA', observacao: `${folga.motivo} — sem marcação de falta` });
      r.folgas++; continue;
    }

    const nome = normNome(ficha.nome_completo);
    const uid = ficha.user_id ?? null;
    const ehMerch = !!uid && merch.has(uid);
    const campo = FUNCOES_CAMPO.includes(ficha.funcao) || ehMerch;
    // Só NORMAL / MEIO_PERIODO contam como presença.
    const temPonto = e.pontosDoDia.some((p) => (p.tipo === 'NORMAL' || p.tipo === 'MEIO_PERIODO')
      && (p.ficha_id === ficha.id || p.colaborador_id === ficha.colaborador_id || p.colaborador_id === ficha.id || normNome(p.colaborador_nome) === nome));

    const igual = (outro: string | null | undefined): boolean => nome !== '' && normNome(outro) === nome;
    let presente = temPonto;
    if (!presente && campo) {
      presente = e.checksDoDia.some((c) => (!!uid && c.responsavel_id === uid) || igual(c.responsavel_nome));
      if (!presente && (ficha.funcao === 'PROMOTOR' || ficha.funcao === 'REPOSITOR')) {
        presente = e.checksDoDia.some((c) => (!!uid && c.repositor_id === uid) || igual(c.repositor));
      }
      if (!presente && ficha.funcao === 'SUPERVISOR') {
        presente = e.checksDoDia.some((c) => (!!uid && c.supervisor_id === uid) || igual(c.supervisor)) || visitasSup.has(nome) && nome !== '';
      }
      if (!presente && ehMerch) presente = e.visitasMerchandiserUserIds.includes(uid);
    }
    if (presente) { r.presentes++; continue; }

    r.criar.push({ ...base, tipo: 'FALTA', observacao: 'Falta marcada automaticamente — sem registo de presença' });
    r.faltas++;
  }
  return r;
}
