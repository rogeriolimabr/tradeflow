import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { textoListaParcial } from '../src/modulos/campo/lista-parcial.ts';

// Issue #478: se o servidor tem mais registos do que o ecrã carregou, o ecrã avisa.
test('textoListaParcial: avisa só quando total > carregados', () => {
  assert.equal(textoListaParcial(30, 25), 'A mostrar 25 de 30 registos: os totais abaixo contam só os carregados.');
  assert.equal(textoListaParcial(25, 25), null);
  assert.equal(textoListaParcial(0, 0), null);
  assert.equal(textoListaParcial(undefined, 5), null);
  assert.equal(textoListaParcial(5, undefined), null);
  assert.equal(textoListaParcial(null, null), null);
  assert.equal(textoListaParcial(Number.NaN, 3), null);
});

test('ecrãs de campo com listar mostram AvisoListaParcial (ou tratam o total à mão)', () => {
  const pasta = new URL('../src/components/campo/', import.meta.url);
  const sem: string[] = [];
  for (const f of readdirSync(pasta).filter((n) => /^pagina-.*\.tsx$/.test(n))) {
    const t = readFileSync(new URL(f, pasta), 'utf8');
    if (!t.includes('recursos.listar')) continue;
    if (!t.includes('<AvisoListaParcial') && !/dados\?\.total/.test(t)) sem.push(f);
  }
  assert.deepEqual(sem, []);
});

test('ecrãs fora do campo com listar mostram AvisoListaParcial (issue #478)', () => {
  const raiz = new URL('../src/components/', import.meta.url);
  const sem: string[] = [];
  for (const d of ['organizacao', 'kubuka', 'quero', 'crm', 'app']) {
    const pasta = new URL(`${d}/`, raiz);
    for (const f of readdirSync(pasta).filter((n) => /^pagina-.*\.tsx$/.test(n))) {
      const t = readFileSync(new URL(f, pasta), 'utf8');
      if (!t.includes('recursos.listar')) continue;
      if (!t.includes('<AvisoListaParcial') && !/dados\?\.total/.test(t)) sem.push(`${d}/${f}`);
    }
  }
  assert.deepEqual(sem, []);
});
