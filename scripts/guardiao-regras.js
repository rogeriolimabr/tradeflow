// GUARDIÃO DAS REGRAS PERMANENTES — NÃO ALTERAR.
// Confere a impressão digital (SHA-256) das regras imutáveis e do verificador automático.
// Se falhar: alguém alterou as regras. Reponha os ficheiros originais (git checkout / backup).
// Nenhuma IA nem pessoa pode atualizar estes valores para "fazer passar" — ver docs/REGRAS-PERMANENTES.md.

import fs from 'node:fs';
import crypto from 'node:crypto';

const TRANCADOS = {
  'docs/REGRAS-PERMANENTES.md': '6bb45ce948a08ad6d81a4329e6ac955cceab6342fe3de425aec4edaa2237f151',
  'scripts/regras.js': '6c00acb5ed355069896425d5bd6bcf4ef401caca011536388196cd3b363e9dfb', // atualizado com autorização do dono em 07/12/2026 (docs/AUTORIZACOES.md)
};

let ok = true;
for (const [arquivo, esperado] of Object.entries(TRANCADOS)) {
  let atual = 'ausente';
  try {
    // Normaliza fim de linha para o resultado ser igual em Windows, Linux e Android.
    atual = crypto.createHash('sha256').update(fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n')).digest('hex');
  } catch { /* ficheiro em falta */ }
  if (atual !== esperado) {
    ok = false;
    console.error(`✗ REGRA PERMANENTE VIOLADA: ${arquivo} foi alterado ou removido.`);
  }
}
if (!ok) {
  console.error('\nAs regras permanentes do TradeFlow são imutáveis. Reponha os ficheiros originais.\n');
  process.exit(1);
}
console.log('✓ Regras permanentes intactas.');
