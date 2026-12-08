import { distanciaMetros } from '../../nucleo/texto.ts';

/** Raio fixo do check-in da Visibilidade PDV (visCheckInOut do Base44: RAIO_METROS = 250). */
export const RAIO_VIS_M = 250;

export type LojaGps = { latitude?: unknown; longitude?: unknown; coordenada_por_confirmar?: unknown }; // tipo-unknown: valores vindos do telemóvel, validados aqui
export type AvaliacaoVis = {
  distancia_loja_m: number | null;
  loja_sem_referencia: boolean;
  motivo_sem_referencia: string | null;
  fora_do_raio: boolean;
  status: 'CHECKIN_FEITO' | 'SEM_REFERENCIA_GPS' | 'FORA_DO_RAIO';
};

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v); // tipo-unknown: valores vindos do telemóvel, validados aqui

/**
 * GPS do check-in/out contra a loja (réplica de visCheckInOut): loja por confirmar ou sem coordenada = sem referência;
 * a distância só se calcula com as duas posições; > 250 m = fora do raio. Nunca bloqueia: só marca o estado.
 */
export function avaliarGpsVis(loja: LojaGps | null, lat: unknown, lng: unknown): AvaliacaoVis { // tipo-unknown: valores vindos do telemóvel, validados aqui
  let semRef = false;
  let motivo: string | null = null;
  let distancia: number | null = null;
  if (loja?.coordenada_por_confirmar === true) { semRef = true; motivo = 'Coordenada da loja por confirmar'; }
  else if (!loja || !num(loja.latitude) || !num(loja.longitude)) { semRef = true; motivo = 'Loja sem coordenada GPS'; }
  else if (num(lat) && num(lng)) distancia = Math.round(distanciaMetros(lat, lng, loja.latitude, loja.longitude));
  const fora = distancia !== null && distancia > RAIO_VIS_M;
  return {
    distancia_loja_m: distancia, loja_sem_referencia: semRef, motivo_sem_referencia: motivo, fora_do_raio: fora,
    status: semRef ? 'SEM_REFERENCIA_GPS' : fora ? 'FORA_DO_RAIO' : 'CHECKIN_FEITO',
  };
}

/** Diferença telemóvel↔servidor em minutos (só diagnóstico; > 5 = horário suspeito). null se a hora do aparelho for inválida. */
export function diferencaRelogioMin(dispositivoEm: unknown, agora: Date): number | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (typeof dispositivoEm !== 'string') return null;
  const t = new Date(dispositivoEm).getTime();
  return Number.isNaN(t) ? null : Math.round((t - agora.getTime()) / 60000);
}

export const PAPEIS_VIS = ['GESTOR', 'SUPERVISOR', 'EXECUTOR', 'MERCHANDISER', 'VISUALIZADOR'] as const;
const PAPEIS_GESTAO_VIS: ReadonlySet<string> = new Set(['GESTOR', 'SUPERVISOR']);
const PAPEIS_ADMIN_VIS: ReadonlySet<string> = new Set(['GESTOR']);
export type VinculoVis = { ativo?: unknown; papel?: unknown } | null | undefined; // tipo-unknown: registo lido do armazenamento

/** Vínculo ativo e utilizável (réplica de vinculoAtivo de visAutorizacao): ativo === true e papel válido. */
export function vinculoVisAtivo(m: VinculoVis): boolean {
  return !!m && m.ativo === true && (PAPEIS_VIS as readonly string[]).includes(String(m.papel));
}

/** Gestão do painel (materiais, metas, leitura da equipa): GESTOR e SUPERVISOR com vínculo ativo; coordenador elevado também. */
export function podeGerirVis(m: VinculoVis, coordenador = false): boolean {
  if (!vinculoVisAtivo(m)) return false;
  return coordenador || PAPEIS_GESTAO_VIS.has(String(m?.papel));
}

/** Administração (atribuição de lojas, painel de visitas): só GESTOR com vínculo ativo; coordenador elevado também. O supervisor não. */
export function podeAdministrarVis(m: VinculoVis, coordenador = false): boolean {
  if (!vinculoVisAtivo(m)) return false;
  return coordenador || PAPEIS_ADMIN_VIS.has(String(m?.papel));
}

/** Papéis que fazem check-in/out (PAPEIS_EXECUTORES de visCheckInOut). */
export const PAPEIS_EXECUTORES_VIS = ['EXECUTOR', 'MERCHANDISER', 'SUPERVISOR'] as const;
export function podeFazerCheckinVis(m: VinculoVis): boolean {
  return vinculoVisAtivo(m) && (PAPEIS_EXECUTORES_VIS as readonly string[]).includes(String(m?.papel));
}

/**
 * Acesso ao módulo (checkModuleActive + checkMembro dos visHelpers): uma só configuração ativa na empresa e um único vínculo ativo
 * com papel executor. Devolve 'modulo' (módulo desligado), 'permissao' (sem vínculo executor) ou null (pode).
 */
export function falhaAcessoVis(configs: readonly Readonly<Record<string, unknown>>[], membros: readonly Readonly<Record<string, unknown>>[]): 'modulo' | 'permissao' | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (configs.length !== 1 || configs[0]?.ativo !== true) return 'modulo';
  if (membros.length !== 1 || !podeFazerCheckinVis(membros[0])) return 'permissao';
  return null;
}

export const ESTADOS_CONCLUSAO_ORDEM = ['FEITA', 'NAO_FEITA'] as const;
export const DECLARACAO_ORDEM = 'Declaro que conferi as informações da tarefa antes de a terminar.';

/**
 * Validação da conclusão de uma ordem (visConcluirOrdem): estado FEITA ou NAO_FEITA; NAO_FEITA exige motivo; confirmação explícita
 * obrigatória; FEITA exige descrição da execução ou foto de evidência. Devolve o campo e a mensagem do 1.º erro, ou null.
 */
export function erroConclusaoOrdem(e: { estado: unknown; motivo: unknown; observacao: unknown; confirmado: unknown; temFoto: boolean }): { campo: string; mensagem: string } | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  const texto = (v: unknown) => typeof v === 'string' && v.trim().length > 0; // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (!(ESTADOS_CONCLUSAO_ORDEM as readonly unknown[]).includes(e.estado)) return { campo: 'estado', mensagem: 'Estado inválido. Use: FEITA ou NAO_FEITA.' };
  if (e.estado === 'NAO_FEITA' && !texto(e.motivo)) return { campo: 'motivo', mensagem: 'Motivo obrigatório quando a ordem não é feita.' };
  if (e.confirmado !== true) return { campo: 'confirmado_conclusao', mensagem: 'Confirmação explícita das informações obrigatória.' };
  if (e.estado === 'FEITA' && !texto(e.observacao) && !e.temFoto) return { campo: 'observacao_conclusao', mensagem: 'Descreve a execução ou junta evidência fotográfica para concluir.' };
  return null;
}

export const EXPOSICOES_VIS = ['OTIMA', 'BOA', 'REGULAR', 'MA'] as const;

/** Validação do levantamento de produto (visSalvarProdutoLevantamento): nome obrigatório; exposição, se vier, OTIMA/BOA/REGULAR/MA. */
export function erroLevantamento(e: { nome: unknown; exposicao: unknown }): { campo: string; mensagem: string } | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (typeof e.nome !== 'string' || e.nome.trim().length === 0) return { campo: 'nome_produto', mensagem: 'nome_produto obrigatório.' };
  if (e.exposicao !== undefined && e.exposicao !== null && e.exposicao !== '' && !(EXPOSICOES_VIS as readonly unknown[]).includes(e.exposicao)) return { campo: 'exposicao', mensagem: 'Exposição inválida. Use: OTIMA, BOA, REGULAR ou MA.' }; // tipo-unknown: valores vindos do telemóvel, validados aqui
  return null;
}

export const TIPOS_APLICACAO_VIS = ['GONDOLA', 'PONTO_EXTRA', 'DISPLAY', 'CARTAZ', 'BANDEIRA', 'OUTRO'] as const;
/** Prazo (horas) após o check-out em que ainda se aceitam evidências pendentes de sincronização (visSalvarAplicacao). */
export const PRAZO_EVIDENCIA_HORAS = 72;

/** Validação da aplicação de material (visSalvarAplicacao): tipo da lista, quantidade inteira 1–10000 (omissão 1) e fotografia obrigatória. */
export function erroAplicacao(e: { tipo: unknown; quantidade: unknown; temFoto: boolean }): { campo: string; mensagem: string } | null { // tipo-unknown: valores vindos do telemóvel, validados aqui
  if (!(TIPOS_APLICACAO_VIS as readonly unknown[]).includes(e.tipo)) return { campo: 'tipo', mensagem: 'Tipo de material inválido.' };
  const q = e.quantidade === undefined || e.quantidade === null || e.quantidade === '' ? 1 : Number(e.quantidade);
  if (!Number.isInteger(q) || q < 1 || q > 10000) return { campo: 'quantidade', mensagem: 'Quantidade inválida (1 a 10000).' };
  if (!e.temFoto) return { campo: 'foto_depois', mensagem: 'Fotografia obrigatória.' };
  return null;
}

/** Fora do prazo de sincronização: check-out há mais de 72 h. */
export function evidenciaForaDoPrazo(checkoutEm: unknown, agora: number = Date.now()): boolean { // tipo-unknown: campo de data lido do armazenamento
  if (typeof checkoutEm !== 'string' || checkoutEm === '') return false;
  const t = new Date(checkoutEm).getTime();
  return Number.isFinite(t) && agora - t > PRAZO_EVIDENCIA_HORAS * 3_600_000;
}
