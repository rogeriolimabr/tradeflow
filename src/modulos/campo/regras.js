// Regras puras do Campo, reutilizáveis (servidor, navegador, importação e outros módulos).
import { vazio, distanciaMetros } from '../../nucleo/texto.ts';
import { temGps, gpsGenerico } from '../pdv/regras.js';
import { VER_EQUIPA, DIA_POR_INDICE } from './opcoes.js';

/** Capacidade (na matriz de permissões) que dá acesso ao trabalho de toda a equipa. */
export const CAPACIDADE = 'campo';

export const veEquipa = (pode) => pode(VER_EQUIPA, CAPACIDADE);

/** Escopo dos registros do Campo: quem não vê a equipa só vê o que é seu (colaborador ligado ao acesso). */
export function escopoDoColaborador(registro, { usuario, pode }) {
  return veEquipa(pode) || (!!usuario.colaborador_id && registro.colaborador_id === usuario.colaborador_id);
}

/**
 * Dentro de antesDeGravar: quem não vê a equipa só grava em seu nome.
 * Devolve o erro (texto) ou null.
 */
export function fixarColaborador({ usuario, pode, valores, final }) {
  if (veEquipa(pode)) return null;
  if (!usuario.colaborador_id) return 'O seu acesso não está ligado a uma ficha de colaborador. Peça ao gestor para o ligar.';
  valores.colaborador_id = usuario.colaborador_id;
  final.colaborador_id = usuario.colaborador_id;
  return null;
}

/**
 * Compara o GPS do check-in com a loja.
 * dentro_raio = null quando a loja não tem GPS fiável (não se pode afirmar nada).
 */
export function avaliarCheckin(loja, latitude, longitude) {
  if (vazio(latitude) || vazio(longitude) || !loja || !temGps(loja) || gpsGenerico(loja)) {
    return { distancia_loja_m: null, dentro_raio: null };
  }
  const distancia = Math.round(distanciaMetros(loja.latitude, loja.longitude, Number(latitude), Number(longitude)));
  return { distancia_loja_m: distancia, dentro_raio: distancia <= (loja.geofence_metros ?? 200) };
}

/** Minutos inteiros entre dois instantes ISO (null se faltar algum ou se a ordem estiver trocada). */
export function minutosEntre(inicio, fim) {
  if (vazio(inicio) || vazio(fim)) return null;
  const m = Math.round((new Date(fim) - new Date(inicio)) / 60000);
  return Number.isFinite(m) && m >= 0 ? m : null;
}

/** Data local de Luanda (UTC+1, sem horário de verão) no formato AAAA-MM-DD. */
export function dataDeLuanda(instante = new Date()) {
  return new Date(new Date(instante).getTime() + 3600000).toISOString().slice(0, 10);
}

/** "AAAA-MM-DD" + "HH:MM" (hora de Luanda) → instante ISO. null se a hora for inválida. */
export function instanteDeLuanda(data, hora) {
  if (vazio(data) || !/^\d{1,2}:\d{2}/.test(String(hora ?? ''))) return null;
  const [h, m] = String(hora).split(':');
  const d = new Date(`${data}T${h.padStart(2, '0')}:${m.slice(0, 2)}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Código do dia da semana (SEG…DOM) de uma data AAAA-MM-DD. */
export function diaDaSemana(data) {
  return DIA_POR_INDICE[new Date(`${data}T12:00:00Z`).getUTCDay()];
}

/**
 * A ação mais importante para quem acompanha a equipa agora (uma só), a partir do início do supervisor.
 * Ordem: validar evidências → prazos vencidos → equipa sem check-in (depois das 9h de hoje) → visitas por fechar → tudo em dia.
 */
export function proximaAcaoSupervisor(d, { podeTratar = true } = {}) {
  const acao = acaoDoSupervisor(d);
  // Quem só consulta (ex.: cliente) vê a mesma prioridade, sem um botão que prometa uma ação que não pode fazer.
  if (podeTratar || acao.tom === 'ok') return acao;
  return { ...acao, texto: 'A equipa do TradeFlow está a tratar. Pode acompanhar o detalhe.', rotulo: 'Ver detalhe' };
}

function acaoDoSupervisor(d) {
  const p = (chave) => d.pendencias.find((x) => x.chave === chave);
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  if (p('por_validar')) return { tom: 'acao', titulo: `Validar ${plural(p('por_validar').total, 'evidência', 'evidências')}`, texto: 'O promotor tratou a ocorrência e enviou prova. Confirme ou peça correção.', href: p('por_validar').href, rotulo: 'Validar agora' };
  if (p('atrasada')) return { tom: 'perigo', titulo: `${plural(p('atrasada').total, 'ocorrência', 'ocorrências')} com prazo vencido`, texto: 'Atribua um responsável ou encerre o que já foi resolvido.', href: p('atrasada').href, rotulo: 'Ver ocorrências' };
  if (d.eh_hoje && d.pulso.sem_inicio > 0 && d.hora >= '09:00') return { tom: 'alerta', titulo: `${plural(d.pulso.sem_inicio, 'pessoa', 'pessoas')} sem check-in`, texto: 'Tinham roteiro hoje e ainda não começaram. Ligue ou registe a ausência.', href: '#equipa', rotulo: 'Ver equipa' };
  if (p('sem_checkout')) return { tom: 'alerta', titulo: `${plural(p('sem_checkout').total, 'visita', 'visitas')} por fechar`, texto: 'Visitas de dias anteriores sem check-out. Feche para a duração contar.', href: p('sem_checkout').href, rotulo: 'Fechar visitas' };
  return { tom: 'ok', titulo: 'Tudo em dia', texto: d.eh_hoje && d.hora < '09:00' ? 'A equipa está a começar o dia. Volte depois das 9h para ver quem já entrou.' : 'Sem pendências para tratar agora.', href: '/relatorios', rotulo: 'Ver relatório' };
}
