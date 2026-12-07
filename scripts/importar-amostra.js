// Carrega a amostra de dados do TradeFlow antigo (seed/amostra-tradeflow.json).
// Uso: npm run amostra            (só acrescenta o que ainda não existe)
//      npm run amostra -- --limpar (apaga os cadastros da amostra e recarrega; mantém usuários)
// Pare o servidor antes de correr este comando.

import fs from 'node:fs';
import path from 'node:path';
import { lerConfig } from '../src/nucleo/servidor/config.ts';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { RECURSOS } from '../src/nucleo/registro.ts';
import { validarRegistro } from '../src/nucleo/validacao.ts';

const config = lerConfig();
const limpar = process.argv.includes('--limpar');
const amostra = JSON.parse(fs.readFileSync(path.join(config.raiz, 'seed/amostra-tradeflow.json'), 'utf8'));
const store = criarArmazenamento(config);
store.backupDiario();

const agora = new Date().toISOString();
const SISTEMA = { id: null, nome: 'importação', papel: 'admin', ativo: true };
const resumo = {};

const colecoes = Object.keys(amostra).filter((c) => RECURSOS[c] || console.warn(`Ignorado: "${c}" não é um cadastro registado.`));
store.transacao(() => {
store.adiarChavesEstrangeiras(); // colaboradores <-> equipes referenciam-se mutuamente
if (limpar) {
  for (const col of [...colecoes].reverse()) for (const r of store.todos(col)) store.remover(col, r.id);
}
for (const col of colecoes) {
  let novos = 0;
  let avisos = 0;
  for (const bruto of amostra[col]) {
    if (store.obter(col, bruto.id)) continue;
    const { _arquivado, id, empresa_id, ...dados } = bruto;
    const { valores, erros } = validarRegistro(col, dados, { podeAdmin: true });
    for (const k of Object.keys(erros)) { valores[k] = null; avisos++; } // guarda o resto; a pendência fica visível
    // Aplica as regras do módulo (ex.: conferência do EAN) sem as restrições de permissão.
    RECURSOS[col].regras.antesDeGravar?.({ usuario: SISTEMA, atual: null, valores, final: { ...valores }, erros: {}, pode: () => true, falhar: () => {}, servicos: {} });
    store.inserir(col, {
      id, ...valores, ...(empresa_id ? { empresa_id } : {}),
      versao: 1, arquivado: !!_arquivado, criado_em: agora, criado_por: null, atualizado_em: agora, atualizado_por: null,
    });
    novos++;
  }
  resumo[col] = { novos, avisos };
}
});
store.gravarTudo();
console.table(resumo);
console.log('Amostra carregada. Inicie o servidor com: npm start');
