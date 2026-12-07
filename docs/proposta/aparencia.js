// Aparência por empresa: estilos, modos e blocos do início. Partilhado entre servidor e navegador.
import { op } from '../../nucleo/opcoes.js';

/** Identidade TradeFlow: amarelo #FCE94F sobre grafite, tipografia Bricolage Grotesque, linhas tracejadas. */
export const COR_TRADEFLOW = '#FCE94F';

export const ESTILOS = [
  op('COCKPIT', 'Cockpit', 'amarelo'),
  op('EXECUTIVO', 'Executivo', 'azul'),
  op('COMPACTO', 'Compacto', 'cinza'),
];
export const DESCRICAO_ESTILO = {
  COCKPIT: 'Instrumentos grandes, alto contraste, para quem acompanha a operação ao vivo.',
  EXECUTIVO: 'Mais espaço e números em destaque, para a direção e para o cliente.',
  COMPACTO: 'Mais informação por ecrã, para o escritório que trabalha em listas.',
};
export const MODOS = [op('AUTOMATICO', 'Automático', 'cinza'), op('ESCURO', 'Escuro', 'cinza'), op('CLARO', 'Claro', 'amarelo')];

/**
 * Blocos do início (cockpit). A ordem guardada na empresa define o que cada cliente vê e por que ordem.
 * `precisa` = permissão mínima para o bloco fazer sentido (sem ela o bloco não aparece).
 */
export const BLOCOS_INICIO = [
  { chave: 'fluxo', rotulo: 'Fluxo do dia', descricao: 'Os passos do dia, do ponto à entrega, com o estado de cada um.', precisa: ['ler', 'visitas'] },
  { chave: 'indicadores', rotulo: 'Instrumentos', descricao: 'Presença no raio, ruptura, visitas e vendas como mostradores.', precisa: ['ler', 'visitas'] },
  { chave: 'atencao', rotulo: 'Requer atenção', descricao: 'Exceções que precisam de alguém agora.', precisa: null },
  { chave: 'equipa', rotulo: 'Equipa hoje', descricao: 'Quem está em loja, quem terminou e quem ainda não começou.', precisa: ['ver_equipa', 'campo'] },
  { chave: 'tendencia', rotulo: 'Tendência 14 dias', descricao: 'Visitas e ruptura dia a dia.', precisa: ['ver_equipa', 'campo'] },
  { chave: 'lojas', rotulo: 'Lojas críticas', descricao: 'Lojas com mais ruptura nos últimos 14 dias.', precisa: ['ver_equipa', 'campo'] },
  { chave: 'vendas', rotulo: 'Vendas e entregas', descricao: 'Pedidos QUERO e entregas KubuKa do dia.', precisa: ['ler', 'quero_pedidos'] },
  { chave: 'qualidade', rotulo: 'Qualidade dos cadastros', descricao: 'Cadastros com dados em falta ou possíveis duplicados.', precisa: null },
];
export const BLOCOS_PADRAO = ['fluxo', 'indicadores', 'atencao', 'equipa', 'tendencia', 'lojas', 'vendas', 'qualidade'];
const CHAVES = new Set(BLOCOS_INICIO.map((b) => b.chave));

/** "a,b,c" → ['a','b','c'] só com blocos conhecidos e sem repetir; vazio = padrão. */
export function lerBlocos(texto) {
  const lista = [...new Set(String(texto ?? '').split(',').map((s) => s.trim()).filter((s) => CHAVES.has(s)))];
  return lista.length ? lista : BLOCOS_PADRAO;
}

/** Texto (preto ou branco) legível sobre uma cor #RRGGBB, pelo contraste WCAG. */
export function textoSobre(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  if (!m) return '#16171D';
  const canal = (i) => { const c = parseInt(m[1].slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const l = 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4);
  // contraste com texto escuro (#16171D, luminância ≈ 0,009) vs. com branco
  return (l + 0.05) / 0.059 >= 1.05 / (l + 0.05) ? '#16171D' : '#FFFFFF';
}

/** Tema efetivo de uma empresa (com os valores da identidade TradeFlow onde faltar). */
export function temaDaEmpresa(e) {
  const cor = e?.cor_primaria || COR_TRADEFLOW;
  return {
    cor,
    corTexto: textoSobre(cor),
    corSecundaria: e?.cor_secundaria || null,
    logo: e?.logo || null,
    estilo: e?.tema_estilo || 'COCKPIT',
    modo: e?.tema_modo || 'AUTOMATICO',
    blocos: lerBlocos(e?.inicio_blocos),
    nome: e?.nome_curto || e?.nome || 'TradeFlow',
  };
}
