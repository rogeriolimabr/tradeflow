// Regras puras do resumo da visita (VisitaLoja do Base44): relatório obrigatório, saúde, alertas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validarRelatorioVisita, saudeLoja, resumirVisita, alertasDaVisita, pontosDaVisita, type LinhaVisita } from '../src/modulos/campo/estoque-loja.ts';

const l = (o: Partial<LinhaVisita> = {}): LinhaVisita => ({ produto_nome: 'P', categoria: null, estoque_qtd: 5, frente_unidades: 2, armazem_unidades: 1, stock_unidades: 3, rutura: false, validade: null, vendas_unidades: 0, pvp_praticado: 0, pvp_referencia: 0, frente_facas: 2, ...o });

test('relatório obrigatório: 5 linhas ou justificação, foto, rutura e validade dos lácteos', () => {
  const cinco = [l(), l(), l(), l(), l()];
  assert.equal(validarRelatorioVisita({ itens: cinco, temFoto: true, justificacao: '', exigeValidade: false }).ok, true);
  const curto = validarRelatorioVisita({ itens: [l()], temFoto: false, justificacao: '', exigeValidade: false });
  assert.deepEqual(curto.faltam.map((f) => f.chave), ['stock_min', 'fotos']);
  assert.match(curto.faltam[0]?.mensagem ?? '', /Faltam 4/);
  assert.equal(validarRelatorioVisita({ itens: [], temFoto: true, justificacao: 'Loja sem sortido', exigeValidade: false }).ok, true);
  assert.match(validarRelatorioVisita({ itens: [], temFoto: true, justificacao: 'curto', exigeValidade: false }).faltam[0]?.mensagem ?? '', /muito curta/);
  const semRutura = validarRelatorioVisita({ itens: [...cinco, l({ estoque_qtd: 0, frente_unidades: 0, armazem_unidades: 0, stock_unidades: 0 })], temFoto: true, justificacao: '', exigeValidade: false });
  assert.deepEqual(semRutura.faltam.map((f) => f.chave), ['ruptura']);
  const lacteo = [...cinco, l({ produto_nome: 'Iogurte' })];
  assert.equal(validarRelatorioVisita({ itens: lacteo, temFoto: true, justificacao: '', exigeValidade: false }).ok, true);
  assert.deepEqual(validarRelatorioVisita({ itens: lacteo, temFoto: true, justificacao: '', exigeValidade: true }).faltam.map((f) => f.chave), ['validade']);
});

test('saúde da loja: fórmula do Base44, limitada a 0–100', () => {
  assert.equal(saudeLoja({ itensTotal: 10, itensRutura: 0, frente: 5, precoOk: true, materialOk: true, concorrente: false, diasSemVisita: 2 }), 100);
  assert.equal(saudeLoja({ itensTotal: 10, itensRutura: 5, frente: 0, precoOk: false, materialOk: false, concorrente: true, diasSemVisita: null }), 24);
  assert.equal(saudeLoja({ itensTotal: 0, itensRutura: 0, frente: 0, precoOk: true, materialOk: true, concorrente: false, diasSemVisita: 30 }), 68);
});

test('resumo e alertas da visita; pontos', () => {
  const itens = [l({ rutura: true, stock_unidades: 0 }), l({ stock_unidades: 4, vendas_unidades: 2, pvp_praticado: 130, pvp_referencia: 100, validade: '2026-12-30' })];
  const r = resumirVisita(itens, (v) => (v === '2026-12-30' ? 4 : null));
  assert.deepEqual(r, { stockTotal: 4, itensEmRutura: 1, cobertura: 2, frenteMedia: 2, precoOk: false, foraDePreco: 1, validadeCurta: 1 });
  assert.deepEqual(alertasDaVisita(r).map((a) => `${a.tipo}:${a.severidade}`), ['RUTURA:MEDIA', 'COBERTURA:ALTA', 'VALIDADE:MEDIA', 'PRECO:MEDIA']);
  assert.equal(alertasDaVisita({ ...r, itensEmRutura: 3 })[0]?.severidade, 'ALTA');
  assert.equal(pontosDaVisita(10, true), 13);
  assert.equal(pontosDaVisita(0, false), 6);
});
