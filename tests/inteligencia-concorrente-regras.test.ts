import test from 'node:test';
import assert from 'node:assert/strict';
import { acaoSugeridaDe, diferencaPrecoPct, impactoDe } from '../src/modulos/crm/inteligencia-concorrente.ts';

test('diferença: arredonda, negativa se o concorrente é mais caro, nula sem preço nosso', () => {
  assert.equal(diferencaPrecoPct(1000, 700), 30);
  assert.equal(diferencaPrecoPct(1000, 1200), -20);
  assert.equal(diferencaPrecoPct(0, 700), null);
  assert.equal(diferencaPrecoPct(1000, null), null);
});
test('impacto: crítico, alto, médio, baixo e ação por omissão', () => {
  assert.equal(impactoDe({ promocao: 'CONFIRMADA' }, 25), 'CRITICO');
  assert.equal(impactoDe({ ponto_extra: true, ruptura: true, facings: 4 }, null), 'CRITICO');
  assert.equal(impactoDe({ ponto_extra: true }, 5), 'ALTO');
  assert.equal(impactoDe({ promocao: 'POSSIVEL' }, null), 'MEDIO');
  assert.equal(impactoDe({}, -5), 'BAIXO');
  assert.equal(acaoSugeridaDe({}, null), 'Acompanhar novamente na próxima visita');
});
