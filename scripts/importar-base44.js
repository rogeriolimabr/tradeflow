// Importa os dados do Base44 (baixados só para leitura em seed/base44/) para o SQLite do TradeFlow:
// catálogo completo, todo o histórico de campo (visitas, fotos, levantamentos, ponto, roteiros, ocorrências)
// e a conta real do TradeFlow CRM (clientes, produtos, pedidos, entregas e saldo de stock).
//
// Uso (servidor parado):   npm run importar-base44
// · Pode correr várias vezes: o que já foi importado é reconhecido (origem_externa) e não se duplica.
// · Tudo numa única transação: ou entra tudo, ou nada. Faz cópia da base antes de começar.
// · Cada registro fica com histórico (versão 1), auditoria e o JSON original completo.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { lerConfig } from '../src/nucleo/servidor/config.ts';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { criarAuditoria } from '../src/nucleo/servidor/auditoria.ts';
import { criarLigacoes } from './base44/ligacoes.js';
import { criarGravador } from './base44/registos.js';
import { importarProdutos } from './base44/produtos.js';
import { importarCampo } from './base44/campo.js';
import { importarOcorrencias } from './base44/ocorrencias.js';
import { importarCrm } from './base44/crm.js';

const config = lerConfig();
const pasta = path.join(config.raiz, 'seed', 'base44');
const ler = (nome) => JSON.parse(fs.readFileSync(path.join(pasta, `${nome}.json`), 'utf8'));
const dados = {
  Produto: ler('Produto'), CheckDiario: ler('CheckDiario'), FotoCheck: ler('FotoCheck'),
  CheckItem: ler('CheckItem'), PontoDigital: ler('PontoDigital'), RoteiroFixo: ler('RoteiroFixo_ativos'),
};
const identidades = ler('identidades');
dados.Ocorrencia = ler('Ocorrencia');
const crm = Object.fromEntries(['Cliente', 'Produto', 'Pedido', 'ItemPedido', 'Entrega', 'MovimentoEstoque', 'OportunidadeCRM'].map((n) => [n, ler(`crm/${n}`)]));

const store = criarArmazenamento(config);
if (!store.contar('empresas')) {
  console.error('A base não tem empresas. Corra primeiro: npm run amostra');
  process.exit(1);
}
const copia = store.backupDiario();
const auditoria = criarAuditoria(store);
const requestId = `base44-${new Date().toISOString().slice(0, 19)}-${crypto.randomBytes(3).toString('hex')}`;
const inicio = Date.now();

const gravar = criarGravador(store, auditoria, { requestId });
store.transacao(() => {
  const empresas = new Set(store.todos('empresas').map((e) => e.id));
  const ligacoes = criarLigacoes(store, identidades);
  importarProdutos({ store, gravar, ligacoes, produtos: dados.Produto, empresas });
  importarCampo({ store, gravar, ligacoes, dados, empresas });
  importarOcorrencias({ store, gravar, ligacoes, ocorrencias: dados.Ocorrencia, empresas });
  importarCrm({ store, gravar, dados: crm });
});
store.gravarTudo();

console.table(gravar.resumo);
console.log(`Importação ${requestId} concluída em ${Math.round((Date.now() - inicio) / 1000)} s. Cópia anterior: ${copia ?? '(memória)'}`);
console.log('O que ficou NAO_IMPORTADO está guardado (com o motivo) na tabela origem_externa.');
