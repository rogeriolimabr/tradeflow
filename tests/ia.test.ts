// Núcleo de IA (TIA): modelo por tarefa, sem chave = erro, saída validada, repetição limitada, tempo limite e consumo registado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { chamarIa, custoEstimado, extrairJson, lerConfigIa, modeloDaTarefa, ErroIaTransitorio } from '../src/nucleo/servidor/ia.ts';
import type { Fornecedor, RegistoConsumo } from '../src/nucleo/servidor/ia.ts';

const saida = z.object({ classe: z.string() });
const base = { modulo: 'crm', funcao: 'classificar', sistema: 's', utilizador: 'u', saida };
const cfg = (extra: Record<string, string> = {}) => lerConfigIa({ ANTHROPIC_API_KEY: 'k', ...extra });
const ok: Fornecedor = async () => ({ texto: '```json\n{"classe":"A"}\n```', tokensEntrada: 1000, tokensSaida: 200, pesquisas: 1 });

test('configuração: modelo por tarefa vem da configuração, com padrão', () => {
  const c = cfg({ TF_IA_MODELOS: 'classificar=m-x, resumir=m-y', TF_IA_MAX_PESQUISAS: '99' });
  assert.equal(modeloDaTarefa(c, 'classificar'), 'm-x');
  assert.equal(modeloDaTarefa(c, 'outra'), 'claude-haiku-5-5');
  assert.equal(c.maxPesquisas, 10);
});

test('sem chave: erro claro 503, registado, sem chamar o fornecedor', async () => {
  const regs: RegistoConsumo[] = [];
  let chamou = false;
  await assert.rejects(
    chamarIa(base, { config: lerConfigIa({}), fornecedor: async () => ((chamou = true), { texto: '{}', tokensEntrada: 0, tokensSaida: 0, pesquisas: 0 }), registar: (r) => regs.push(r) }),
    (e: { status?: number }) => e.status === 503,
  );
  assert.equal(chamou, false);
  assert.equal(regs[0]?.sucesso, false);
});

test('saída válida passa, custo e consumo ficam registados; JSON vem limpo de cercas', async () => {
  const regs: RegistoConsumo[] = [];
  const r = await chamarIa({ ...base, pesquisas: 5 }, { config: cfg(), fornecedor: ok, registar: (x) => regs.push(x) });
  assert.deepEqual(r, { classe: 'A' });
  assert.equal(regs[0]?.sucesso, true);
  assert.equal(regs[0]?.custoUsd, custoEstimado('claude-haiku-5-5', 1000, 200, 1));
  assert.equal(extrairJson('texto {"a":1} fim'), '{"a":1}');
});

test('saída fora do esquema ou sem JSON é recusada (nunca inventa) e não repete', async () => {
  let n = 0;
  const mau: Fornecedor = async () => (n++, { texto: '{"outra":1}', tokensEntrada: 1, tokensSaida: 1, pesquisas: 0 });
  await assert.rejects(chamarIa(base, { config: cfg(), fornecedor: mau }), (e: { status?: number }) => e.status === 502);
  assert.equal(n, 1);
  const sem: Fornecedor = async () => ({ texto: 'não sei', tokensEntrada: 1, tokensSaida: 1, pesquisas: 0 });
  await assert.rejects(chamarIa(base, { config: cfg(), fornecedor: sem }), (e: { status?: number }) => e.status === 502);
});

test('falha transitória repete até ao limite e depois falha; o limite de pesquisas é respeitado', async () => {
  let n = 0;
  const instavel: Fornecedor = async () => { n++; throw new ErroIaTransitorio('429'); };
  await assert.rejects(chamarIa(base, { config: cfg({ TF_IA_TENTATIVAS: '3' }), fornecedor: instavel }), (e: { status?: number }) => e.status === 502);
  assert.equal(n, 3);
  let n2 = 0;
  const recupera: Fornecedor = async (p) => { n2++; assert.equal(p.pesquisas, 2); if (n2 === 1) throw new ErroIaTransitorio('500'); return ok(p); };
  assert.deepEqual(await chamarIa({ ...base, pesquisas: 9 }, { config: cfg({ TF_IA_MAX_PESQUISAS: '2' }), fornecedor: recupera }), { classe: 'A' });
  assert.equal(n2, 2);
});

test('tempo limite aborta o pedido', async () => {
  const lento: Fornecedor = (p) => new Promise((_, rej) => p.sinal.addEventListener('abort', () => rej(new Error('abortado'))));
  const c = { ...cfg(), tempoLimiteMs: 20, tentativas: 1 };
  await assert.rejects(chamarIa(base, { config: c, fornecedor: lento }), (e: { status?: number; message: string }) => e.status === 502 && /tempo limite/.test(e.message));
});
