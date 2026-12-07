// Testa o esquema SQL (db/esquema) com o SQLite embutido no Node (node:sqlite).
// Garante na base de dados: sem clientes/produtos duplicados, sem quantidade/preço/stock inventados,
// histórico imutável e o fluxo de pedido do QUERO ligado ao CRM e ao KubuKa.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* Node sem SQLite embutido */ }
const pular = DatabaseSync ? false : 'node:sqlite indisponível nesta versão do Node';

const AGORA = '2026-12-07T10:00:00.000Z';
const t = { criado_em: AGORA, atualizado_em: AGORA };

function base() {
  const db = new DatabaseSync(':memory:');
  const dir = path.join(process.cwd(), 'db', 'esquema');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  const ins = (tabela, dados) => {
    const k = Object.keys(dados);
    db.prepare(`INSERT INTO ${tabela} (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...k.map((x) => dados[x]));
  };
  ins('empresas', { id: 'E1', nome: 'Mafcom', ...t });
  ins('empresas', { id: 'E2', nome: 'Sadadel', ...t });
  ins('lojas', { id: 'L1', empresa_id: 'E1', nome: 'Kero Talatona', ...t });
  ins('colaboradores', { id: 'C1', empresa_id: 'E1', nome: 'Ana Motorista', funcao: 'MOTORISTA', ...t });
  ins('produtos', { id: 'P1', empresa_id: 'E1', nome: 'Azeitonas 500 g', sku: 'ALIMO-500', ean: '4006381333931', preco_kz: 2290, ...t });
  ins('produtos', { id: 'P2', empresa_id: 'E1', nome: 'Óleo bidão', sku: 'OLEO-BIDAO', unidade_venda: 'BIDAO', ...t }); // sem quantidade: NULL
  ins('kubuka_locais_stock', { id: 'A1', empresa_id: 'E1', tipo: 'ARMAZEM', nome: 'Armazém Viana', principal: 1, criado_em: AGORA });
  ins('kubuka_locais_stock', { id: 'A2', empresa_id: 'E1', tipo: 'ARMAZEM', nome: 'Armazém Cacuaco', criado_em: AGORA });
  return { db, ins, um: (sql, ...p) => db.prepare(sql).get(...p) };
}

const falha = (fn, re) => assert.throws(fn, re);

test('CRM: o mesmo telefone ou NIF nunca gera segundo cliente', { skip: pular }, () => {
  const { ins, um } = base();
  ins('crm_clientes', { id: 'K1', empresa_id: 'E1', nome: 'João', telefone: '923 000 111', nif: '540-212', origem: 'QUERO', ...t });
  assert.equal(um('SELECT telefone_norm n FROM crm_clientes').n, '244923000111');
  falha(() => ins('crm_clientes', { id: 'K2', empresa_id: 'E1', nome: 'João Dup', telefone: '+244 923-000-111', origem: 'CRM', ...t }), /UNIQUE/);
  falha(() => ins('crm_clientes', { id: 'K3', empresa_id: 'E1', nome: 'João NIF', nif: '540212', origem: 'CRM', ...t }), /UNIQUE/);
  falha(() => ins('crm_clientes', { id: 'K4', empresa_id: 'E1', nome: 'Sem contacto', origem: 'CRM', ...t }), /CHECK/);
  ins('crm_clientes', { id: 'K5', empresa_id: 'E2', nome: 'Outra empresa', telefone: '923000111', origem: 'CRM', ...t }); // outra empresa: permitido
  ins('crm_clientes', { id: 'K6', empresa_id: 'E1', nome: 'Loja como cliente', loja_id: 'L1', origem: 'TRADEFLOW', ...t });
  falha(() => ins('crm_clientes', { id: 'K7', empresa_id: 'E1', nome: 'Loja de novo', loja_id: 'L1', origem: 'CRM', ...t }), /UNIQUE/);
});

test('Catálogo: código (SKU/EAN) nunca repete nem fica ambíguo; bidão sem quantidade fica NULL', { skip: pular }, () => {
  const { ins, um } = base();
  falha(() => ins('produtos', { id: 'PX', empresa_id: 'E1', nome: 'Dup', sku: 'alimo-500', ...t }), /UNIQUE/);
  falha(() => ins('produtos', { id: 'PY', empresa_id: 'E1', nome: 'Dup EAN', ean: '4006381333931', ...t }), /UNIQUE/);
  falha(() => ins('produtos', { id: 'PZ', empresa_id: 'E1', nome: 'SKU = EAN de outro', sku: '4006381333931', ...t }), /Código já usado/);
  const b = um("SELECT unidades_por_embalagem u, conteudo_litros l, preco_kz p FROM produtos WHERE id = 'P2'");
  assert.deepEqual([b.u, b.l, b.p], [null, null, null]);
});

test('QUERO: pedido não confirma com quantidade ou preço em falta; itens bloqueiam após confirmar', { skip: pular }, () => {
  const { db, ins, um } = base();
  ins('crm_clientes', { id: 'K1', empresa_id: 'E1', nome: 'João', telefone: '923000111', origem: 'QUERO', ...t });
  ins('quero_pedidos', { id: 'Q1', empresa_id: 'E1', numero: 'Q-0001', cliente_id: 'K1', loja_id: 'L1', canal: 'WHATSAPP', request_id: 'req-1', ...t });
  ins('quero_pedido_itens', { id: 'I1', pedido_id: 'Q1', produto_id: 'P1' }); // quantidade e preço por saber
  assert.equal(um("SELECT total_kz FROM quero_pedidos_totais WHERE pedido_id = 'Q1'").total_kz, null);
  falha(() => db.exec(`UPDATE quero_pedidos SET status = 'CONFIRMADO', confirmado_em = '${AGORA}' WHERE id = 'Q1'`), /sem quantidade ou sem preço/);
  falha(() => ins('quero_pedido_itens', { id: 'I2', pedido_id: 'Q1', produto_id: 'P1', quantidade: 1 }), /UNIQUE/);
  db.exec("UPDATE quero_pedido_itens SET quantidade = 3, preco_unitario_kz = 2290, preco_origem = 'TABELA' WHERE id = 'I1'");
  db.exec(`UPDATE quero_pedidos SET status = 'CONFIRMADO', confirmado_em = '${AGORA}' WHERE id = 'Q1'`);
  assert.equal(um("SELECT total_kz FROM quero_pedidos_totais WHERE pedido_id = 'Q1'").total_kz, 6870);
  falha(() => db.exec("UPDATE quero_pedido_itens SET quantidade = 99 WHERE id = 'I1'"), /bloqueados/);
  falha(() => ins('quero_pedidos', { id: 'Q2', empresa_id: 'E1', numero: 'Q-0002', cliente_id: 'K1', canal: 'APP', request_id: 'req-1', ...t }), /UNIQUE/);
  falha(() => db.exec("DELETE FROM quero_pedidos WHERE id = 'Q1'"), /não se apagam/);
  falha(() => db.exec("UPDATE quero_pedidos SET status = 'RASCUNHO' WHERE id = 'Q1'"), /não permitida/);
  assert.equal(um("SELECT valor_kz FROM tf_vendas_quero WHERE loja_id = 'L1'").valor_kz, 6870);
});

test('KubuKa: saldo desconhecido é NULL, sem negativo, sem baixa dupla, movimentos imutáveis', { skip: pular }, () => {
  const { db, ins, um } = base();
  const saldo = (p, l) => um('SELECT saldo FROM kubuka_saldos WHERE produto_id = ? AND local_id = ?', p, l)?.saldo;
  ins('kubuka_movimentos_stock', { id: 'M0', empresa_id: 'E1', produto_id: 'P2', local_id: 'A1', tipo: 'ENTRADA', quantidade: 5 });
  assert.equal(saldo('P2', 'A1'), null, 'sem contagem de abertura o saldo não é inventado');
  ins('kubuka_movimentos_stock', { id: 'M1', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'SALDO_ABERTURA', quantidade: 10 });
  falha(() => ins('kubuka_movimentos_stock', { id: 'M2', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'SAIDA_VENDA', quantidade: 15 }), /Stock insuficiente/);
  ins('kubuka_movimentos_stock', { id: 'M3', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'SAIDA_VENDA', quantidade: 3, origem_tipo: 'quero_pedido_itens', origem_id: 'I1', origem_modulo: 'QUERO' });
  assert.equal(saldo('P1', 'A1'), 7);
  falha(() => ins('kubuka_movimentos_stock', { id: 'M4', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'SAIDA_VENDA', quantidade: 3, origem_tipo: 'quero_pedido_itens', origem_id: 'I1' }), /UNIQUE/);
  falha(() => ins('kubuka_movimentos_stock', { id: 'M5', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'SAIDA_VENDA', quantidade: 0 }), /CHECK/);
  falha(() => ins('kubuka_movimentos_stock', { id: 'M6', empresa_id: 'E1', produto_id: 'P1', local_id: 'A1', tipo: 'AJUSTE_NEGATIVO', quantidade: 1 }), /CHECK/);
  falha(() => db.exec("UPDATE kubuka_movimentos_stock SET quantidade = 1 WHERE id = 'M3'"), /imutáveis/);
  falha(() => db.exec("DELETE FROM kubuka_movimentos_stock WHERE id = 'M3'"), /imutáveis/);
});

test('Entrega: uma ativa por pedido; quantidade entregue começa NULL', { skip: pular }, () => {
  const { db, ins, um } = base();
  ins('crm_clientes', { id: 'K1', empresa_id: 'E1', nome: 'João', telefone: '923000111', origem: 'QUERO', ...t });
  ins('quero_pedidos', { id: 'Q1', empresa_id: 'E1', numero: 'Q-1', cliente_id: 'K1', canal: 'APP', request_id: 'r', ...t });
  ins('quero_pedido_itens', { id: 'I1', pedido_id: 'Q1', produto_id: 'P1', quantidade: 2, preco_unitario_kz: 2290, preco_origem: 'TABELA' });
  db.exec(`UPDATE quero_pedidos SET status = 'CONFIRMADO', confirmado_em = '${AGORA}' WHERE id = 'Q1'`);
  ins('kubuka_entregas', { id: 'N1', empresa_id: 'E1', numero: 'E-1', pedido_id: 'Q1', cliente_id: 'K1', local_saida_id: 'A1', ...t });
  ins('kubuka_entrega_itens', { id: 'NI1', entrega_id: 'N1', pedido_item_id: 'I1', quantidade_prevista: 2 });
  assert.equal(um('SELECT quantidade_entregue q FROM kubuka_entrega_itens').q, null);
  falha(() => ins('kubuka_entregas', { id: 'N2', empresa_id: 'E1', numero: 'E-2', pedido_id: 'Q1', cliente_id: 'K1', local_saida_id: 'A1', ...t }), /UNIQUE/);
  falha(() => db.exec("UPDATE kubuka_entrega_itens SET quantidade_entregue = 3 WHERE id = 'NI1'"), /CHECK/);
  falha(() => db.exec("UPDATE kubuka_entregas SET status = 'PARCIAL' WHERE id = 'N1'"), /CHECK/); // parcial exige motivo
});

test('Histórico: interações do CRM, auditoria e versões nunca se apagam nem repetem', { skip: pular }, () => {
  const { db, ins } = base();
  ins('crm_clientes', { id: 'K1', empresa_id: 'E1', nome: 'João', telefone: '923000111', origem: 'QUERO', ...t });
  const evento = { empresa_id: 'E1', cliente_id: 'K1', tipo: 'PEDIDO', origem_modulo: 'QUERO', referencia_recurso: 'quero_pedidos', referencia_id: 'Q1', resumo: 'Pedido Q-1' };
  ins('crm_interacoes', { id: 'H1', ...evento });
  falha(() => ins('crm_interacoes', { id: 'H2', ...evento }), /UNIQUE/);
  falha(() => db.exec("DELETE FROM crm_interacoes WHERE id = 'H1'"), /imutável/);
  ins('auditoria', { id: 'AU1', modulo: 'quero', recurso: 'quero_pedidos', registro_id: 'Q1', acao: 'criar' });
  falha(() => db.exec("UPDATE auditoria SET acao = 'x'"), /imutável/);
  ins('historico_registros', { id: 'HR1', recurso: 'quero_pedidos', registro_id: 'Q1', versao: 1, dados: '{"status":"RASCUNHO"}' });
  falha(() => ins('historico_registros', { id: 'HR2', recurso: 'quero_pedidos', registro_id: 'Q1', versao: 1, dados: '{}' }), /UNIQUE/);
  falha(() => db.exec('DELETE FROM historico_registros'), /imutável/);
});
