// Monta os serviços completos (núcleo + módulos) numa pasta temporária, sem Next.js.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { montarServicos } from '../src/nucleo/servidor/contexto.ts';

export function ambiente() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-teste-'));
  const config = { dadosDir: dir, adminEmail: 'admin@teste.ao', versao: 'teste', raiz: process.cwd() };
  const store = criarArmazenamento(config);
  const s = montarServicos({ store, config });
  const admin = { id: 'u-admin', nome: 'Admin', papel: 'admin', ativo: true, empresa_id: null };
  const emp1 = s.registros.criar(admin, 'empresas', { nome: 'Empresa Um' });
  const emp2 = s.registros.criar(admin, 'empresas', { nome: 'Empresa Dois' });
  const gestor1 = { id: 'u-g1', nome: 'Gestor 1', papel: 'gestor', ativo: true, empresa_id: emp1.id };
  const promotor1 = { id: 'u-p1', nome: 'Promotor 1', papel: 'promotor', ativo: true, empresa_id: emp1.id };
  const fechar = () => { store.fechar(); fs.rmSync(dir, { recursive: true, force: true }); };
  return { ...s, dir, config, admin, emp1, emp2, gestor1, promotor1, fechar };
}

/** Executa e devolve o erro (ou falha o teste se não houver erro). */
export function erroDe(fn) {
  try { fn(); } catch (e) { return e; }
  throw new Error('Era esperado um erro.');
}

/** Versão assíncrona de erroDe. */
export async function erroDeAsync(fn) {
  try { await fn(); } catch (e) { return e; }
  throw new Error('Era esperado um erro.');
}
