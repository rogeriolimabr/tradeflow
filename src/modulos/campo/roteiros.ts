// Regras puras do roteiro (réplica de Roteiro.jsx do Base44): estado de cada dia e cumprimento.
import { z } from 'zod';
import { CODIGOS_DIA } from './escalas.ts';

export type DiaSemana = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM';
export type EstadoDia = 'FOLGA' | 'SEM_ROTEIRO' | 'COM_ROTEIRO';
export type EstadoLoja = 'VISITADA' | 'NAO_VISITADA';
export type Cumprimento =
  | { tipo: 'FOLGA' | 'SEM_ROTEIRO'; previsto: 0; realizado: 0; percentagem: null }
  | { tipo: 'ROTA'; previsto: number; realizado: number; percentagem: number };

/** Estado do dia: folga coletiva vence; sem rota ativa = SEM_ROTEIRO (nunca 0 % nem 100 %). */
export function estadoDoDia(folga: boolean, lojasPrevistas: number): EstadoDia {
  if (folga) return 'FOLGA';
  return lojasPrevistas > 0 ? 'COM_ROTEIRO' : 'SEM_ROTEIRO';
}

/** Loja prevista: visitada se houver visita concluída (com saída) nela; senão não visitada. */
export function estadoDaLoja(visitaConcluida: boolean): EstadoLoja {
  return visitaConcluida ? 'VISITADA' : 'NAO_VISITADA';
}

/** Cumprimento do dia. Folga e sem roteiro não têm percentagem. */
export function cumprimentoDoDia(folga: boolean, previsto: number, realizado: number): Cumprimento {
  if (folga) return { tipo: 'FOLGA', previsto: 0, realizado: 0, percentagem: null };
  if (previsto <= 0) return { tipo: 'SEM_ROTEIRO', previsto: 0, realizado: 0, percentagem: null };
  const feitas = Math.min(Math.max(realizado, 0), previsto);
  return { tipo: 'ROTA', previsto, realizado: feitas, percentagem: Math.round((feitas / previsto) * 100) };
}

/** Funções que têm roteiro no Base44 (repositor, promotor, supervisor). */
export const FUNCOES_COM_ROTEIRO = ['REPOSITOR', 'PROMOTOR', 'SUPERVISOR'];

const configFolgasSchema = z.record(z.string(), z.object({ dias_semana: z.array(z.coerce.number()) }).passthrough());

/**
 * Dias de folga coletiva da empresa (0 = domingo … 6 = sábado), como diasFolgaColetiva do Base44:
 * a configuração `folgas_coletivas` (JSON) da empresa vence; senão `dias_folga` da empresa; senão domingo.
 * Configuração ilegível é ignorada (nunca rebenta).
 */
export function diasFolgaColetiva(empresaId: string, configuracaoJson: string | null | undefined, diasFolgaEmpresa: readonly number[] | null | undefined): number[] {
  if (configuracaoJson) {
    try {
      const lida = configFolgasSchema.safeParse(JSON.parse(configuracaoJson));
      const entrada = lida.success ? lida.data[empresaId] : undefined;
      if (entrada) return entrada.dias_semana.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    } catch { /* configuração ilegível: cai para os dias da empresa */ }
  }
  const proprios = (diasFolgaEmpresa ?? []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  return proprios.length > 0 ? proprios : [0];
}

/**
 * Dias de folga (0 = domingo … 6 = sábado) a partir do recurso `folgas_empresa` (códigos DOM…SAB): a fonte única das folgas coletivas (#211).
 * Só conta o que está ativo e não arquivado. Para os roteiros, o resultado entra em `diasFolgaColetiva` (sem registos ⇒ domingo);
 * a escala das ações (`gerarEscala`) usa os mesmos registos, mas sem registos não salta nenhum dia.
 */
export function diasDeFolgasEmpresa(folgas: readonly { dia?: unknown; ativo?: unknown; arquivado?: unknown }[]): number[] { // tipo-unknown: linhas genéricas do armazenamento
  const dias = new Set<number>();
  for (const f of folgas) {
    if (f.arquivado || f.ativo === false) continue;
    const n = (CODIGOS_DIA as readonly string[]).indexOf(String(f.dia));
    if (n >= 0) dias.add(n);
  }
  return [...dias].sort((a, b) => a - b);
}

/** A folga coletiva só vale para quem tem roteiro (repositor, promotor, supervisor). */
export function ehFolgaDoColaborador(funcao: string, diaSemanaNumero: number, diasFolga: readonly number[]): boolean {
  return FUNCOES_COM_ROTEIRO.includes(funcao) && diasFolga.includes(diaSemanaNumero);
}

export interface LinhaRoteiro { loja_id: string; ordem: number }
/**
 * Duplicar um dia para outro (duplicarRota do Base44): o destino fica com as mesmas lojas, pela ordem
 * do dia de origem, renumeradas de 1; o que o destino tinha antes é substituído. Origem vazia não faz nada.
 */
export function duplicarDia(origem: readonly LinhaRoteiro[]): LinhaRoteiro[] {
  return [...origem].sort((a, b) => a.ordem - b.ordem).map((l, i) => ({ loja_id: l.loja_id, ordem: i + 1 }));
}

const DIAS_POR_NUMERO: readonly DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const dataIsoSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Dia da semana (código e número 0 = domingo) de uma data AAAA-MM-DD, sem depender do fuso do servidor. */
export function diaDaSemanaDeData(data: string): { codigo: DiaSemana; numero: number } {
  const iso = dataIsoSchema.parse(data);
  const numero = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return { codigo: DIAS_POR_NUMERO[numero] as DiaSemana, numero };
}

export interface LinhaFixa { colaborador_id: string; dia_semana: DiaSemana; loja_id: string; ordem: number; ativo?: boolean }
export interface ColaboradorRoteiro { id: string; funcao: string; empresa_id: string }
export interface RoteiroDiarioGerado {
  data: string; colaborador_id: string; lojas_ids: string[]; total_lojas: number; lojas_visitadas: 0; status: 'pendente';
}
export interface ResultadoGeracao { criar: RoteiroDiarioGerado[]; ja_existiam: number; folga: number }

/**
 * Gerar o roteiro diário a partir do roteiro fixo (gerarRoteirosDiariosFixos do Base44), para uma data:
 * um roteiro por colaborador; não cria se já existir roteiro do colaborador nessa data; não cria em folga
 * coletiva da empresa (só para quem tem roteiro) nem quando o dia não tem lojas. Lojas pela ordem do dia,
 * sem repetir; linhas inativas ignoradas. Começa pendente, 0 lojas visitadas.
 */
export function gerarRoteirosDiarios(
  data: string,
  colaboradores: readonly ColaboradorRoteiro[],
  linhas: readonly LinhaFixa[],
  diasFolgaPorEmpresa: Readonly<Record<string, readonly number[]>>,
  jaExistentes: readonly string[],
): ResultadoGeracao {
  const { codigo, numero } = diaDaSemanaDeData(data);
  const existentes = new Set(jaExistentes);
  const criar: RoteiroDiarioGerado[] = [];
  let jaExistiam = 0;
  let folga = 0;
  for (const c of colaboradores) {
    if (!FUNCOES_COM_ROTEIRO.includes(c.funcao)) continue;
    if (existentes.has(c.id)) { jaExistiam++; continue; }
    if (ehFolgaDoColaborador(c.funcao, numero, diasFolgaPorEmpresa[c.empresa_id] ?? [])) { folga++; continue; }
    const doDia = linhas.filter((l) => l.colaborador_id === c.id && l.dia_semana === codigo && l.ativo !== false);
    const lojas = [...new Set(duplicarDia(doDia).map((l) => l.loja_id))];
    if (lojas.length === 0) { folga++; continue; }
    criar.push({ data, colaborador_id: c.id, lojas_ids: lojas, total_lojas: lojas.length, lojas_visitadas: 0, status: 'pendente' });
  }
  return { criar, ja_existiam: jaExistiam, folga };
}

export interface ProgressoRoteiro { lojas_visitadas: number; total_lojas: number; status: 'pendente' | 'em_andamento' | 'concluido' }
/**
 * Progresso do roteiro do dia (atualizarProgressoRoteiro do Base44): conta as lojas DO ROTEIRO que têm ficha do dia
 * concluída (cada loja conta uma vez; fichas de lojas fora do roteiro não contam). 0 = pendente, todas = concluído,
 * entre as duas = em andamento (no Base44 "em_curso"). Roteiro sem lojas fica pendente.
 */
export function progressoDoRoteiro(lojasDoRoteiro: readonly string[], lojasComFichaConcluida: readonly string[]): ProgressoRoteiro {
  const norm = (s: string): string => s.trim().toLowerCase();
  const previstas = new Set(lojasDoRoteiro.map(norm).filter((s) => s !== ''));
  const feitas = new Set(lojasComFichaConcluida.map(norm).filter((s) => previstas.has(s)));
  const total = previstas.size;
  const status = feitas.size === 0 ? 'pendente' : feitas.size >= total ? 'concluido' : 'em_andamento';
  return { lojas_visitadas: feitas.size, total_lojas: total, status };
}

export interface UtilizadorAlvo { id: string; funcao: string; empresa_id?: string | null }
export type ResultadoPedidoRoteiro =
  | { ok: true; alvos: string[]; titulo: string; conteudo: string }
  | { ok: false; status: 400 | 403 | 404; mensagem: string };
const FUNCOES_QUE_PEDEM = ['supervisor', 'promotor', 'repositor', 'coordenador'];
/**
 * Pedido de roteiro à coordenação (pedirRoteiroSupervisor do Base44): só campo pode pedir; precisa de empresa;
 * notificam-se os coordenadores DA MESMA empresa e todos os admin/misto; sem repetidos; sem ninguém = recusa.
 */
export function pedirRoteiro(
  quem: { funcao: string; empresa_id?: string | null; nome: string; empresa_nome?: string | null },
  utilizadores: readonly UtilizadorAlvo[],
): ResultadoPedidoRoteiro {
  if (!FUNCOES_QUE_PEDEM.includes(quem.funcao)) return { ok: false, status: 403, mensagem: 'Apenas utilizadores de campo podem pedir roteiro.' };
  const empresa = quem.empresa_id ?? '';
  if (empresa === '') return { ok: false, status: 400, mensagem: 'Sem empresa associada.' };
  const alvos = [...new Set(utilizadores
    .filter((u) => u.id !== '' && (u.funcao === 'admin' || u.funcao === 'misto' || (u.funcao === 'coordenador' && u.empresa_id === empresa)))
    .map((u) => u.id))];
  if (alvos.length === 0) return { ok: false, status: 404, mensagem: 'Não foram encontrados coordenadores/admins para notificar.' };
  return {
    ok: true,
    alvos,
    titulo: `Pedido de roteiro — ${quem.nome}`,
    conteudo: `${quem.nome} (supervisor) pede a montagem do roteiro de visitas. Empresa: ${quem.empresa_nome ?? empresa}.`,
  };
}

export interface ColaboradorLote { id: string; funcao: string; supervisor_id?: string | null }
export interface RotaExistenteLote { id: string; colaborador_id: string; dia_semana: DiaSemana }
export type OperacaoLote =
  | { tipo: 'atualizar'; rota_id: string; colaborador_id: string; lojas_ids: string[]; visitas_planeadas: number; ordem: 1 }
  | { tipo: 'criar'; colaborador_id: string; dia_semana: DiaSemana; lojas_ids: string[]; visitas_planeadas: number; ordem: 1; supervisor_id: string; status: 'PLANEADA'; ativo: true };
export type ResultadoLote = { ok: true; operacoes: OperacaoLote[] } | { ok: false; status: 400; mensagem: string };

/** Equipa do lote (LoteSupervisorModal): o próprio supervisor + todos os repositores e promotores; não depende do supervisor de cada um. */
export function equipaDoLote(supervisorId: string, colaboradores: readonly ColaboradorLote[]): ColaboradorLote[] {
  if (!colaboradores.some((c) => c.id === supervisorId && c.funcao === 'SUPERVISOR')) return [];
  return colaboradores.filter((c) => c.id === supervisorId || c.funcao === 'REPOSITOR' || c.funcao === 'PROMOTOR');
}

/**
 * Lote por supervisor (guardarTudo do Base44): monta o dia de toda a equipa de uma vez. Não há lote ao domingo;
 * o supervisor tem de existir e ser SUPERVISOR. Rota existente do dia é atualizada (mesmo para ficar vazia);
 * rota nova só se houver lojas. Lojas sem repetidos, ordem 1, visitas planeadas = nº de lojas, estado PLANEADA.
 */
export function planearLoteSupervisor(
  supervisorId: string,
  dia: DiaSemana,
  colaboradores: readonly ColaboradorLote[],
  lojasPorColaborador: Readonly<Record<string, readonly string[]>>,
  rotasExistentes: readonly RotaExistenteLote[],
): ResultadoLote {
  if (dia === 'DOM') return { ok: false, status: 400, mensagem: 'O lote não monta o domingo.' };
  const equipa = equipaDoLote(supervisorId, colaboradores);
  if (equipa.length === 0) return { ok: false, status: 400, mensagem: 'Supervisor inválido ou sem equipa.' };
  const operacoes: OperacaoLote[] = [];
  for (const c of equipa) {
    const lojas = [...new Set(lojasPorColaborador[c.id] ?? [])];
    const existente = rotasExistentes.find((r) => r.colaborador_id === c.id && r.dia_semana === dia);
    if (existente) operacoes.push({ tipo: 'atualizar', rota_id: existente.id, colaborador_id: c.id, lojas_ids: lojas, visitas_planeadas: lojas.length, ordem: 1 });
    else if (lojas.length > 0) operacoes.push({ tipo: 'criar', colaborador_id: c.id, dia_semana: dia, lojas_ids: lojas, visitas_planeadas: lojas.length, ordem: 1, supervisor_id: c.supervisor_id || supervisorId, status: 'PLANEADA', ativo: true });
  }
  return { ok: true, operacoes };
}

export interface RotaHistorico { id: string; ativo: boolean; status: string; criado_em: string }
export type ResultadoArquivo =
  | { ok: true; alteracao: { ativo: false; status: 'ARQUIVADA' } }
  | { ok: false; status: 409; mensagem: string };

/** Desativar rota (Roteiro.jsx desativarRota): fica ativo=false e status ARQUIVADA para o histórico; arquivar de novo é recusado. */
export function arquivarRota(rota: Pick<RotaHistorico, 'ativo' | 'status'>): ResultadoArquivo {
  if (!rota.ativo || rota.status === 'ARQUIVADA') return { ok: false, status: 409, mensagem: 'A rota já está arquivada.' };
  return { ok: true, alteracao: { ativo: false, status: 'ARQUIVADA' } };
}

/** Histórico (Rota.filter ativo=false, -created_date, limite 100): só as desativadas, a mais recente primeiro. */
export function historicoDeRotas<T extends RotaHistorico>(rotas: readonly T[]): T[] {
  return rotas.filter((r) => !r.ativo).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, 100);
}
