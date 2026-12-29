import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, veEquipa } from '../regras.js';
import { blocosDaLoja, numerosUsados, ultimoContiguoBloco, saldoPorBloco, saldoPromotora, validarListaCupoes, verificarCupoesTroca, type MovimentoCupao } from '../cupoes.ts';

const TIPOS = [op('ENTREGA_PROMOTORA', 'Entrega à promotora', 'azul'), op('ENTREGA_CONSUMIDOR', 'Entrega ao consumidor', 'verde'), op('DEVOLUCAO', 'Devolução', 'roxo'),
  op('TRANSFERENCIA', 'Transferência', 'amarelo'), op('ANULACAO', 'Anulação', 'vermelho'), op('PERDA', 'Perda', 'cinza'), op('AJUSTE_CONTAGEM', 'Ajuste de contagem', 'roxo')];
// Só o servidor mexe nestes campos.
const SO_SERVIDOR = ['numero_registro', 'sequencia', 'acao_nome', 'promotora_nome', 'saldo_delta', 'saldo_apos', 'autor_id', 'autor_nome', 'entregue_por_id', 'entregue_por_nome',
  'autorizado_por_id', 'autorizado_por_nome', 'anula_registro', 'transferencia_id', 'transferencia_par_id', 'destino_promotora_nome', 'data', 'hora'];
const SO_SUPERVISAO = ['ENTREGA_PROMOTORA', 'ANULACAO', 'TRANSFERENCIA'];
// tipo-unknown: valor lido da base, normalizado aqui
const norm = (s: unknown): string => String(s ?? '').trim().toLowerCase();

/**
 * Razão de cupões (réplica de MovimentoCupao e cupoesCampo do Base44): só se acrescenta, nunca se edita nem se arquiva; o número de registo,
 * o efeito no saldo (saldo_delta), o saldo depois, o autor e a hora vêm do servidor. Entrega à promotora, anulação (e, mais tarde,
 * transferência e ajuste) só a supervisão. Entrega ao consumidor exige venda da ação, número livre dentro de um bloco da loja e saldo no
 * bloco; devolução e perda exigem motivo e a perda exige saldo; anular reverte o efeito sem apagar o original, uma só vez.
 */
export const movimentosCupao = definirRecurso({
  nome: 'movimentos_cupao',
  rotulo: 'Movimentos de cupões',
  singular: 'Movimento de cupões',
  icone: 'etiqueta',
  campoTitulo: 'numero_registro',
  ordemPadrao: '-criado_em',
  descricao: 'Razão dos cupões: entregas, trocas, devoluções, perdas e anulações, com o saldo de cada promotora.',
  campos: [
    { nome: 'numero_registro', rotulo: 'Registo', tipo: 'texto', max: 40, somenteLeitura: true, lista: true },
    { nome: 'sequencia', rotulo: 'Sequência', tipo: 'numero', min: 0, somenteLeitura: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true, filtro: true },
    { nome: 'promotora_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'saldo_delta', rotulo: 'Efeito no saldo', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'numero', min: 0, lista: true },
    { nome: 'saldo_apos', rotulo: 'Saldo depois', tipo: 'numero', somenteLeitura: true },
    { nome: 'serie_inicial', rotulo: 'Série inicial', tipo: 'texto', max: 20 },
    { nome: 'serie_final', rotulo: 'Série final', tipo: 'texto', max: 20 },
    { nome: 'cupao_numero', rotulo: 'Número(s) do cupão', tipo: 'texto', max: 500 },
    { nome: 'venda_id', rotulo: 'Venda', tipo: 'ref', ref: 'vendas' },
    { nome: 'troca_id', rotulo: 'Troca registada', tipo: 'ref', ref: 'participantes_voucher', ajuda: 'Alternativa à venda: a entrega corresponde a esta troca de embalagens (cupões = vouchers da troca).' },
    { nome: 'registo_simples', rotulo: 'Registo simples', tipo: 'booleano', padrao: false, ajuda: 'Entrega ao consumidor sem venda nem troca: só o número de um cupão do seu bloco (registar_cupao_simples do Base44).' },
    { nome: 'autor_id', rotulo: 'Autor (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'autor_nome', rotulo: 'Autor', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'entregue_por_id', rotulo: 'Entregue por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'entregue_por_nome', rotulo: 'Entregue por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 1000 },
    { nome: 'destino_promotora_id', rotulo: 'Promotora de destino', tipo: 'ref', ref: 'colaboradores' },
    { nome: 'destino_promotora_nome', rotulo: 'Nome do destino', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'transferencia_id', rotulo: 'Transferência', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'transferencia_par_id', rotulo: 'Movimento par', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'autorizado_por_id', rotulo: 'Autorizado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'autorizado_por_nome', rotulo: 'Autorizado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'anula_registro', rotulo: 'Registo anulado', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'anula_movimento_id', rotulo: 'Movimento anulado', tipo: 'ref', ref: 'movimentos_cupao' },
    { nome: 'prova_entrega_uri', rotulo: 'Prova de entrega', tipo: 'texto', max: 500 },
    { nome: 'talao_ultimo_usado', rotulo: 'Último usado no talão', tipo: 'numero', min: 0 },
    { nome: 'talao_nota', rotulo: 'Nota do talão', tipo: 'texto', max: 500 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 5, somenteLeitura: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.colaborador_id && r.promotora_id === usuario.colaborador_id),
  distribuicoes: [{ titulo: 'Movimentos por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      if (!vazio(ctx.definir?.transferencia_par_id)) return; // par do destino criado pelo servidor em depois: todos os campos vêm de `definir`
      if (atual) { erros.tipo = 'Um movimento de cupões não se altera: acrescenta-se outro (anulação, devolução, ajuste).'; return; }
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      for (const k of SO_SERVIDOR) fixar(k, null);
      const tipo = String(final.tipo ?? '');
      const equipa = veEquipa(pode);
      if (SO_SUPERVISAO.includes(tipo) && !equipa) { erros.tipo = 'Este movimento só o supervisor ou a coordenação podem registar.'; return; }
      const destinoId = String(final.destino_promotora_id ?? '');
      if (tipo !== 'TRANSFERENCIA') fixar('destino_promotora_id', null);
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      const todos = servicos.store.todos('movimentos_cupao').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id);
      const lidos: MovimentoCupao[] = todos.map((r) => ({ id: String(r.id), tipo: String(r.tipo), loja: norm(r.loja_nome), serie_inicial: String(r.serie_inicial ?? ''), serie_final: String(r.serie_final ?? ''),
        quantidade: Number(r.quantidade) || 0, cupao_numero: String(r.cupao_numero ?? ''), promotora_id: String(r.promotora_id ?? ''), saldo_delta: Number(r.saldo_delta) || 0,
        anula_movimento_id: String(r.anula_movimento_id ?? ''), talao_ultimo_usado: Number(r.talao_ultimo_usado) || 0, criado_em: String(r.criado_em ?? ''), talao_ajustado_em: String(r.talao_ajustado_em ?? '') }));

      // Quem é a promotora: quem não vê a equipa só mexe nos seus cupões.
      let origem: MovimentoCupao | undefined;
      if (tipo === 'ANULACAO') {
        if (vazio(final.anula_movimento_id)) { erros.anula_movimento_id = 'Indique o movimento a anular.'; return; }
        const alvo = todos.find((r) => r.id === final.anula_movimento_id);
        if (!alvo) { erros.anula_movimento_id = 'Movimento não encontrado nesta ação.'; return; }
        if (alvo.tipo === 'TRANSFERENCIA') { erros.anula_movimento_id = 'Uma transferência não se anula por metades: registe uma transferência em sentido contrário.'; return; }
        if (alvo.tipo === 'ANULACAO') { erros.anula_movimento_id = 'Não é possível anular uma anulação.'; return; }
        if (lidos.some((m) => m.tipo === 'ANULACAO' && m.anula_movimento_id === alvo.id)) { erros.anula_movimento_id = 'Este movimento já foi anulado.'; return; }
        if (vazio(final.motivo)) { erros.motivo = 'Motivo da anulação é obrigatório.'; return; }
        origem = lidos.find((m) => m.id === alvo.id);
        fixar('promotora_id', (alvo.promotora_id ?? null) as Valor); fixar('loja_nome', (alvo.loja_nome ?? null) as Valor);
        fixar('quantidade', Number(alvo.quantidade) || 0); fixar('anula_registro', (alvo.numero_registro ?? null) as Valor);
      } else if (!equipa) {
        if (!usuario.colaborador_id) { erros.promotora_id = 'O seu acesso não está ligado a uma ficha de colaborador. Peça ao gestor para o ligar.'; return; }
        fixar('promotora_id', usuario.colaborador_id);
      }
      if (vazio(final.promotora_id)) { erros.promotora_id = 'Promotora é obrigatória.'; return; }
      let pessoa;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.promotora_id)); } catch { erros.promotora_id = 'Pessoa inexistente.'; return; }
      const pid = String(final.promotora_id);
      const saldoAntes = saldoPromotora(lidos, [pid]);
      let loja = norm(final.loja_nome);
      let quantidade = Math.floor(Number(final.quantidade) || 0);
      let delta = 0;

      if (tipo === 'ENTREGA_PROMOTORA') {
        if (loja === '') { erros.loja_nome = 'Loja é obrigatória.'; return; }
        if (quantidade <= 0) { erros.quantidade = 'Quantidade tem de ser maior que zero.'; return; }
        delta = quantidade;
        fixar('entregue_por_id', usuario.id); fixar('entregue_por_nome', usuario.nome);
      } else if (tipo === 'ENTREGA_CONSUMIDOR') {
        if (vazio(final.cupao_numero)) { erros.cupao_numero = 'Número do cupão é obrigatório.'; return; }
        // Contra troca registada (entregar_cupao do Base44): os cupões são os vouchers da troca, na loja da troca, uma só entrega por troca.
        let cupoesDaTroca = 0; let numerosDaTroca: string[] = []; let deOutrasTrocas: string[] = [];
        // tipo-unknown: o id da troca vem do registo e só se compara por igualdade
        const numerosDeTrocas = (exceto: unknown) => servicos.store.todos('participantes_voucher')
          .filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id && r.id !== exceto && r.estado_troca !== 'ANULADA')
          .flatMap((r) => String(r.voucher_numero ?? '').split(',').map((n) => n.trim()).filter(Boolean));
        if (!vazio(final.troca_id)) {
          const troca = servicos.store.todos('participantes_voucher').find((r) => r.id === final.troca_id && r.empresa_id === usuario.empresa_id && !r.arquivado);
          if (!troca || troca.acao_id !== final.acao_id) { erros.troca_id = 'CUPOM_SEM_TROCA: a troca registada não foi encontrada nesta ação.'; return; }
          if (troca.estado_troca === 'ANULADA') { erros.troca_id = 'CUPOM_SEM_TROCA: esta troca está anulada.'; return; }
          if (!equipa && troca.colaborador_id !== pid) { erros.troca_id = 'Esta troca foi registada por outra pessoa.'; return; }
          const jaEntregue = todos.some((r) => r.tipo === 'ENTREGA_CONSUMIDOR' && r.troca_id === final.troca_id && !lidos.some((a) => a.tipo === 'ANULACAO' && a.anula_movimento_id === r.id));
          if (jaEntregue) { erros.troca_id = 'Esta troca já tem os cupões entregues.'; return; }
          cupoesDaTroca = Math.floor(Number(troca.qtd_vouchers) || 0);
          numerosDaTroca = String(troca.voucher_numero ?? '').split(',').map((n) => n.trim()).filter(Boolean);
          deOutrasTrocas = numerosDeTrocas(troca.id);
          if (cupoesDaTroca <= 0) { erros.troca_id = 'A troca não gera cupões.'; return; }
          fixar('venda_id', null); fixar('loja_nome', String(troca.loja_nome ?? '')); loja = norm(troca.loja_nome);
        } else if (final.registo_simples === true) {
          // Registo simples (registar_cupao_simples): um só cupão, sem venda nem troca; bloco, uso e saldo validam-se abaixo.
          if (!vazio(final.venda_id)) { erros.venda_id = 'No registo simples não se indica venda.'; return; }
          if (quantidade > 1 || String(final.cupao_numero).trim().split(/[\s,;]+/).filter(Boolean).length !== 1) { erros.cupao_numero = 'O registo simples aceita um só cupão.'; return; }
          if (vazio(final.loja_nome)) { erros.loja_nome = 'Loja é obrigatória.'; return; }
          deOutrasTrocas = numerosDeTrocas(null); fixar('venda_id', null); fixar('troca_id', null);
        } else {
          const venda = vazio(final.venda_id) ? null : servicos.store.todos('vendas').find((v) => v.id === final.venda_id && v.empresa_id === usuario.empresa_id && !v.arquivado);
          if (!venda || venda.acao_id !== final.acao_id) { erros.venda_id = 'CUPOM_SEM_VENDA: a venda registada não foi encontrada nesta ação.'; return; }
          // Entrega por venda: os números já atribuídos a uma troca não anulada da ação não se podem usar aqui (issue #513).
          deOutrasTrocas = numerosDeTrocas(null);
        }
        const lista = validarListaCupoes(final.cupao_numero, cupoesDaTroca || Math.max(1, quantidade || 1));
        if ('erro' in lista) { erros.cupao_numero = lista.erro; return; }
        quantidade = lista.numeros.length;
        if (numerosDaTroca.length && [...numerosDaTroca].sort().join(',') !== [...lista.numeros].sort().join(',')) { erros.cupao_numero = `Os cupões entregues têm de ser os da troca (${numerosDaTroca.join(', ')}).`; return; }
        // Entregas desta troca anuladas pela própria correção da supervisão (motivo «Correção da troca: …», só a supervisão anula) não queimam
        // os números: a nova entrega pode manter os que não mudaram. Uma anulação manual continua a queimar (issue #513).
        const porCorrecao = new Set(todos.filter((r) => r.tipo === 'ANULACAO' && String(r.motivo ?? '').startsWith('Correção da troca:')).map((r) => String(r.anula_movimento_id)));
        const libertadas = new Set(vazio(final.troca_id) ? [] : todos.filter((r) => r.troca_id === final.troca_id && porCorrecao.has(String(r.id))).map((r) => String(r.id)));
        const daLoja = lidos.filter((m) => !libertadas.has(m.id) && (m.loja === '' || m.loja === loja));
        const usados = numerosUsados(daLoja, deOutrasTrocas);
        const blocos = blocosDaLoja(daLoja, usados);
        const veredito = verificarCupoesTroca(blocos, usados, lista.numeros);
        const fora = veredito.find((v) => v.fora_bloco);
        if (fora) { erros.cupao_numero = `CUPAO_FORA_DO_BLOCO: o cupão ${fora.numero} não pertence a nenhum bloco desta loja.`; return; }
        // Os números da entrega anulada pela correção ficam livres para esta troca mesmo abaixo da âncora do talão, desde que nenhum outro movimento ou troca os use.
        const proprios = new Set(todos.filter((r) => libertadas.has(String(r.id))).flatMap((r) => String(r.cupao_numero ?? '').split(/[\s,;]+/).filter(Boolean)));
        // Na correção da supervisão (entrega anterior desta troca anulada por «Correção da troca:») vale a regra do Base44: só conta quem já usa o número
        // (outro movimento ou troca); estar abaixo da âncora do talão não o queima (issue #524).
        const emCorrecao = libertadas.size > 0;
        const usado = veredito.find((v) => v.usado && !((proprios.has(v.numero) || emCorrecao) && !usados.has(v.numero)));
        if (usado) { erros.cupao_numero = `O cupão ${usado.numero} já foi usado.${numerosDaTroca.length ? ' Se a entrega desta troca foi anulada, a supervisão tem de usar «corrigir» na troca com números novos.' : ''}`; return; }
        // Saldo do bloco específico da promotora (cada intervalo de entrega é independente).
        const doBloco = saldoPorBloco(lidos.filter((m) => m.promotora_id === pid));
        for (const n of lista.numeros) {
          const b = doBloco.find((x) => Number(n) >= Number(x.serie_inicial) && Number(n) <= Number(x.serie_final));
          if (!b || b.saldo <= 0) { erros.cupao_numero = `SALDO_INSUFICIENTE: sem saldo no bloco ${b ? `${b.serie_inicial}-${b.serie_final}` : '?'} (saldo atual: ${b ? b.saldo : 0}).`; return; }
        }
        fixar('cupao_numero', lista.numeros.join(' '));
        delta = -quantidade;
      } else if (tipo === 'DEVOLUCAO') {
        if (quantidade <= 0) { erros.quantidade = 'Quantidade inválida.'; return; }
        if (vazio(final.motivo)) { erros.motivo = 'Motivo é obrigatório para a devolução.'; return; }
        delta = quantidade;
      } else if (tipo === 'PERDA') {
        if (quantidade <= 0) { erros.quantidade = 'Quantidade inválida.'; return; }
        if (vazio(final.motivo)) { erros.motivo = 'Motivo é obrigatório para a perda.'; return; }
        if (saldoAntes < quantidade) { erros.quantidade = `SALDO_INSUFICIENTE: saldo insuficiente para baixar ${quantidade} (saldo: ${saldoAntes}).`; return; }
        delta = -quantidade;
      } else if (tipo === 'AJUSTE_CONTAGEM') {
        // Âncora do talão (réplica de ajustar_talao): a promotora confirma o próximo cupão físico X; fica talao_ultimo_usado = X-1 no bloco ativo.
        if (loja === '') { erros.loja_nome = 'Loja é obrigatória.'; return; }
        const ultimoDado = Number(final.talao_ultimo_usado);
        const proximoTalao = ultimoDado + 1;
        if (!Number.isInteger(ultimoDado) || !/^\d{5}$/.test(String(proximoTalao))) { erros.talao_ultimo_usado = 'Próximo do talão inválido (5 dígitos).'; return; }
        const daLoja = lidos.filter((m) => m.loja === '' || m.loja === loja);
        const blocos = blocosDaLoja(daLoja, numerosUsados(daLoja));
        const ativo = blocos[0];
        if (!ativo) { erros.loja_nome = 'Sem bloco ativo para esta loja.'; return; }
        if (proximoTalao < ativo.si || proximoTalao > ativo.sf) { erros.talao_ultimo_usado = `FORA_DO_BLOCO_ATIVO: o próximo do talão (${proximoTalao}) tem de estar dentro do bloco ativo ${ativo.si}-${ativo.sf}.`; return; }
        const ultimo = ultimoContiguoBloco(ativo, numerosUsados(daLoja));
        if (proximoTalao <= ultimo) { erros.talao_ultimo_usado = `ABAIXO_DO_ULTIMO: o próximo do talão (${proximoTalao}) tem de ser acima do último usado (${ultimo}).`; return; }
        quantidade = 0; delta = 0;
        fixar('serie_inicial', String(ativo.si)); fixar('serie_final', String(ativo.sf));
        if (vazio(final.talao_nota)) fixar('talao_nota', `talão físico a ${proximoTalao} em ${dataDeLuanda()}`);
      } else if (tipo === 'TRANSFERENCIA') {
        // Par de movimentos (origem −q, destino +q) com o mesmo transferencia_id; o par do destino cria-se em aoCriar. Só a supervisão (travado acima).
        if (destinoId === '') { erros.destino_promotora_id = 'Origem e destino são obrigatórios.'; return; }
        if (destinoId === pid) { erros.destino_promotora_id = 'Origem e destino não podem ser iguais.'; return; }
        let destino;
        try { destino = servicos.registros.obterNoEscopo(usuario, 'colaboradores', destinoId); } catch { erros.destino_promotora_id = 'Pessoa de destino inexistente.'; return; }
        if (quantidade <= 0) { erros.quantidade = 'Quantidade inválida.'; return; }
        if (saldoAntes < quantidade) { erros.quantidade = `SALDO_INSUFICIENTE: a promotora de origem não tem saldo suficiente (saldo: ${saldoAntes}).`; return; }
        delta = -quantidade;
        fixar('destino_promotora_nome', String(destino.nome ?? '')); fixar('transferencia_id', globalThis.crypto.randomUUID());
        fixar('autorizado_por_id', usuario.id); fixar('autorizado_por_nome', usuario.nome);
        if (vazio(final.motivo)) fixar('motivo', 'Transferência autorizada');
      } else if (tipo === 'ANULACAO') {
        delta = -(origem?.saldo_delta ?? 0);
      }
      if (tipo === 'ENTREGA_PROMOTORA') { // o intervalo, quando vem, tem de ser válido (inicial ≤ final)
        const si = Number(final.serie_inicial); const sf = Number(final.serie_final);
        if (!vazio(final.serie_inicial) || !vazio(final.serie_final)) {
          if (!Number.isInteger(si) || !Number.isInteger(sf) || si <= 0 || sf < si) { erros.serie_final = 'A série tem de ser um intervalo válido (inicial ≤ final).'; return; }
        }
      }
      // O número de registo é único por empresa (índice da base), por isso a sequência conta todos os movimentos da empresa.
      const sequencia = servicos.store.todos('movimentos_cupao').filter((r) => r.empresa_id === usuario.empresa_id).reduce((m, r) => Math.max(m, Number(r.sequencia) || 0), 0) + 1;
      const ano = dataDeLuanda().slice(0, 4);
      fixar('sequencia', sequencia); fixar('numero_registro', `CUP-${ano}-${String(sequencia).padStart(4, '0')}`);
      fixar('acao_nome', String(acao.nome ?? '')); fixar('promotora_nome', String(pessoa.nome ?? ''));
      fixar('quantidade', quantidade); fixar('saldo_delta', delta); fixar('saldo_apos', Math.round((saldoAntes + delta) * 100) / 100);
      fixar('autor_id', usuario.id); fixar('autor_nome', usuario.nome);
      if (tipo === 'ANULACAO') { fixar('autorizado_por_id', usuario.id); fixar('autorizado_por_nome', usuario.nome); }
      fixar('data', dataDeLuanda()); fixar('hora', new Date(Date.now() + 3600000).toISOString().slice(11, 16));
    },
    // Depois de gravar a origem, dentro da mesma transação (e nunca numa simulação): se algo falhar, nada fica gravado.
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      if (registro.tipo !== 'TRANSFERENCIA' || !vazio(registro.transferencia_par_id)) return; // o par do destino já traz o par: não repete
      const destinoId = String(registro.destino_promotora_id ?? '');
      const saldoDestino = saldoPromotora(servicos.store.todos('movimentos_cupao').filter((r) => !r.arquivado && r.empresa_id === registro.empresa_id && r.acao_id === registro.acao_id)
        .map((r) => ({ id: String(r.id), tipo: String(r.tipo), loja: '', promotora_id: String(r.promotora_id ?? ''), saldo_delta: Number(r.saldo_delta) || 0 })), [destinoId]);
      const quantidade = Number(registro.quantidade) || 0; const sequencia = Number(registro.sequencia) + 1;
      const par = servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: registro.acao_id, tipo: 'TRANSFERENCIA' }, { porServico: true, definir: {
        sequencia, numero_registro: `CUP-${String(registro.numero_registro).split('-')[1]}-${String(sequencia).padStart(4, '0')}`, acao_nome: registro.acao_nome, loja_nome: registro.loja_nome,
        promotora_id: destinoId, promotora_nome: registro.destino_promotora_nome, quantidade, saldo_delta: quantidade, saldo_apos: Math.round((saldoDestino + quantidade) * 100) / 100,
        motivo: registro.motivo, transferencia_id: registro.transferencia_id, transferencia_par_id: registro.id, autor_id: registro.autor_id, autor_nome: registro.autor_nome,
        autorizado_por_id: registro.autorizado_por_id, autorizado_por_nome: registro.autorizado_por_nome, data: registro.data, hora: registro.hora } });
      void par;
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um movimento de cupões não se arquiva: anula-se com outro movimento.'); },
  },
});
