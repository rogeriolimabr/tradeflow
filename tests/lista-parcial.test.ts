import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { textoListaParcial } from '../src/lib/lista-parcial.ts';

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

// Issues #487 e #490: cada lista de um ecrã (também as auxiliares, que só dão nomes) tem o seu aviso, em todas as pastas.
test('cada recursos.listar de um ecrã tem aviso próprio', () => {
  // Listas que usam o total do servidor à mão (justificado): contagem pura (por_pagina: 1) ou frase própria «X de Y».
  const tratadasAMao = new Set(['campo/pagina-vendas-campo.tsx:carga', 'quero/pagina-painel-vendedor.tsx:clientes', 'crm/pagina-auditoria-edicoes.tsx:confirmadas']);
  const raiz = new URL('../src/components/', import.meta.url);
  const sem: string[] = [];
  let listas = 0;
  for (const d of ['campo', 'organizacao', 'kubuka', 'quero', 'crm', 'app']) {
    const pasta = new URL(`${d}/`, raiz);
    for (const f of readdirSync(pasta).filter((n) => /^pagina-.*\.tsx$/.test(n))) {
      const t = readFileSync(new URL(f, pasta), 'utf8');
      for (const linha of t.split('\n')) {
        if (!linha.includes('recursos.listar(')) continue;
        listas += 1;
        const nome = /const (\w+) = useCarregar\(/.exec(linha);
        const desest = /const \{[^}]*\bdados\b[^}]*\} = useCarregar\(/.test(linha);
        const prefixo = nome ? `${nome[1]}\\.dados` : desest ? 'dados' : null;
        if (!prefixo) sem.push(`${d}/${f}: lista sem variável reconhecível: ${linha.trim().slice(0, 70)}`);
        else if (!new RegExp(`(AvisoListaParcial[^>]*|textoListaParcial\\()\\b${prefixo}\\?\\.total`).test(t)) { const chave = `${d}/${f}:${nome ? nome[1] : 'dados'}`; if (!tratadasAMao.has(chave)) sem.push(chave); }
      }
    }
  }
  assert.ok(listas > 0);
  assert.deepEqual(sem, []);
});

test('textoListaParcial: lista auxiliar de nomes tem texto próprio', () => {
  assert.equal(textoListaParcial(250, 200, 'lojas'), 'Só foram carregados 200 de 250 lojas: nalguns registos o nome pode faltar.');
  assert.equal(textoListaParcial(200, 200, 'lojas'), null);
});

// Issue #487: o seletor «Ver como» (fora de pagina-*.tsx) também avisa quando há mais funções do que as carregadas.
test('textoListaParcial: frase final configurável e ver-como.tsx avisa', () => {
  assert.equal(textoListaParcial(250, 200, 'funções', 'nem todas aparecem na lista.'), 'Só foram carregados 200 de 250 funções: nem todas aparecem na lista.');
  const t = readFileSync(new URL('../src/components/app/ver-como.tsx', import.meta.url), 'utf8');
  assert.match(t, /textoListaParcial\(dados\?\.total/);
  assert.match(t, /por_pagina: 200/);
});

test('ficheiros fora de pagina-*.tsx que listam recursos também tratam o total (issue #487)', () => {
  const raiz = new URL('../src/components/', import.meta.url);
  const sem: string[] = [];
  for (const d of ['organizacao', 'kubuka', 'quero', 'crm', 'app', 'campo']) {
    const pasta = new URL(`${d}/`, raiz);
    for (const f of readdirSync(pasta).filter((n) => /\.(tsx|jsx)$/.test(n) && !/^pagina-/.test(n))) {
      const t = readFileSync(new URL(f, pasta), 'utf8');
      if (!t.includes('recursos.listar')) continue;
      if (!t.includes('AvisoListaParcial') && !t.includes('textoListaParcial') && !/dados\?\.total/.test(t)) sem.push(`${d}/${f}`);
    }
  }
  assert.deepEqual(sem, []);
});
