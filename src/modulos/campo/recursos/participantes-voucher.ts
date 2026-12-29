import type { DefAcao, Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { ORIGENS_CUPOM, aplicarCorrecaoTroca, atribuirNumerosAuto, calcularTroca, erroDecidirParticipante, erroLimites, erroNumerosCupoes, estadoPelaFatura, normalizarTelefone, provaDaFoto } from '../participante-voucher.ts';

const ESTADOS = [op('VALIDA', 'Válida', 'verde'), op('EM_REVISAO', 'Em revisão', 'amarelo'), op('ANULADA', 'Anulada', 'cinza')];
const SO_SERVIDOR = ['acao_nome', 'loja_nome', 'numero_factura', 'data_factura', 'valor_factura', 'promotora_nome', 'user_id', 'qtd_embalagens', 'qtd_vouchers',
  'estado_troca', 'voucher_numero_auto', 'prova_entrega', 'prova_parcial', 'anulado_por_id', 'anulado_por_nome', 'motivo_anulacao', 'anulado_em', 'data', 'hora', 'correcao_voucher_numero', 'correcao_loja_nome', 'correcao_motivo', 'editado_supervisor', 'correcoes_historico'];

/**
 * Participante de uma troca de vouchers (réplica de ParticipanteVoucher): quem trocou, numa fatura da ação (troca_id = faturas_troca).
 * O servidor refaz os vouchers pela tabela da mecânica, aplica os limites da mecânica ativa (por telefone e por dia, 0 = sem limite),
 * copia loja/número/data da fatura e nasce VALIDA ou EM_REVISAO conforme a fatura (anulada = recusa). request_id único (reenvio não duplica).
 * Só a supervisão confirma (fatura válida) ou anula (motivo ≥5), uma só vez; não se edita nem se arquiva. Foto dos vouchers entregues (origem da foto → prova de entrega/parcial pelo servidor) e números dos cupões (um por voucher, sem repetidos nem usados noutra troca da ação).
 */
export const participantesVoucher = definirRecurso({
  nome: 'participantes_voucher',
  rotulo: 'Participantes de vouchers',
  singular: 'Participante de vouchers',
  icone: 'etiqueta',
  campoTitulo: 'nome_completo',
  ordemPadrao: '-criado_em',
  descricao: 'Pessoas que trocaram embalagens por vouchers numa ação, com a fatura e os vouchers entregues.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'troca_id', rotulo: 'Fatura da troca', tipo: 'ref', ref: 'faturas_troca', obrigatorio: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'numero_factura', rotulo: 'Número da fatura', tipo: 'texto', max: 60, somenteLeitura: true },
    { nome: 'data_factura', rotulo: 'Data da fatura', tipo: 'data', somenteLeitura: true },
    { nome: 'valor_factura', rotulo: 'Valor da fatura (Kz)', tipo: 'numero', somenteLeitura: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'nome_completo', rotulo: 'Nome do participante', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'genero', rotulo: 'Género', tipo: 'enum', opcoes: [op('M', 'Masculino', 'azul'), op('F', 'Feminino', 'roxo'), op('Outro', 'Outro', 'cinza')], padrao: 'Outro' },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'texto', max: 30, obrigatorio: true, lista: true },
    { nome: 'embalagens_lista', rotulo: 'Embalagens (JSON)', tipo: 'textoLongo', max: 2000, obrigatorio: true, ajuda: 'Lista [{"tipo":"350g","qtd":2}]; os vouchers são calculados pelo servidor.' },
    { nome: 'qtd_embalagens', rotulo: 'Embalagens', tipo: 'numero', somenteLeitura: true },
    { nome: 'qtd_vouchers', rotulo: 'Vouchers', tipo: 'numero', somenteLeitura: true, lista: true },
    { nome: 'foto_cupom_uri', rotulo: 'Foto dos vouchers entregues', tipo: 'texto', max: 400 },
    { nome: 'origem_cupom', rotulo: 'Origem da foto', tipo: 'enum', padrao: 'GALERIA', filtro: true, opcoes: [op('CAMARA_DIRETA', 'Câmara do app', 'verde'), op('CAMARA_SISTEMA', 'Câmara do sistema', 'azul'),
      op('GALERIA', 'Galeria', 'amarelo'), op('OFFLINE', 'Offline', 'azul'), op('SEM_FOTO', 'Sem foto', 'cinza')] },
    { nome: 'prova_entrega', rotulo: 'Prova de entrega', tipo: 'booleano', padrao: false, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'prova_parcial', rotulo: 'Prova parcial', tipo: 'booleano', padrao: false, somenteLeitura: true },
    { nome: 'foto_cupom_em', rotulo: 'Foto tirada em', tipo: 'dataHora' },
    { nome: 'foto_cupom_lat', rotulo: 'Latitude da foto', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'foto_cupom_lng', rotulo: 'Longitude da foto', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'foto_cupom_precisao_m', rotulo: 'Precisão do GPS (m)', tipo: 'numero', min: 0 },
    { nome: 'voucher_numero', rotulo: 'Números dos cupões', tipo: 'texto', max: 200, ajuda: 'Um número de 5 dígitos por voucher.' },
    { nome: 'numeros_automaticos', rotulo: 'Atribuir números do bloco', tipo: 'booleano', padrao: false, ajuda: 'Sem números escritos, o servidor atribui os próximos livres do bloco da loja.' },
    { nome: 'voucher_numero_auto', rotulo: 'Números atribuídos automaticamente', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'estado_troca', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'EM_REVISAO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'anulado_por_id', rotulo: 'Anulado por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'anulado_por_nome', rotulo: 'Anulado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'motivo_anulacao', rotulo: 'Motivo da anulação', tipo: 'texto', max: 500, ajuda: 'Preencher antes de anular.' },
    { nome: 'anulado_em', rotulo: 'Anulado em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'correcao_voucher_numero', rotulo: 'Corrigir números dos cupões', tipo: 'texto', max: 200, ajuda: 'Só a supervisão; aplica-se com a ação Corrigir.' },
    { nome: 'correcao_loja_nome', rotulo: 'Corrigir loja', tipo: 'texto', max: 200 },
    { nome: 'correcao_motivo', rotulo: 'Motivo da correção', tipo: 'texto', max: 500 },
    { nome: 'editado_supervisor', rotulo: 'Corrigido pela supervisão', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
    { nome: 'correcoes_historico', rotulo: 'Histórico de correções (JSON)', tipo: 'textoLongo', max: 8000, somenteLeitura: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo', max: 1000 },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', obrigatorio: true, max: 64, oculto: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 8, somenteLeitura: true },
  ],
  unicos: [['request_id']],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Trocas por estado', campo: 'estado_troca' }],
  pendencias: [{ chave: 'por_confirmar', rotulo: 'Trocas por confirmar', teste: (r) => r.estado_troca === 'EM_REVISAO' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) { // a troca fica como foi lançada; só o motivo se escreve, pela supervisão e antes de anular
        for (const k of Object.keys(valores)) {
          if ((k === 'motivo_anulacao' || k.startsWith('correcao_')) && veEquipa(pode) && atual.estado_troca !== 'ANULADA') continue;
          fixar(k, atual[k] ?? null);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      const telefone = normalizarTelefone(vazio(final.telefone) ? null : String(final.telefone));
      if (!telefone) erros.telefone = 'Telefone inválido (9 a 15 dígitos).';
      if (vazio(final.nome_completo) || String(final.nome_completo).trim().length < 3) erros.nome_completo = 'Escreva o nome completo.';
      const troca = calcularTroca(vazio(final.embalagens_lista) ? null : String(final.embalagens_lista));
      if ('erro' in troca) erros.embalagens_lista = troca.erro;
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let fatura;
      try { fatura = servicos.registros.obterNoEscopo(usuario, 'faturas_troca', String(final.troca_id)); } catch { erros.troca_id = 'Fatura inexistente.'; return; }
      if (fatura.acao_id !== final.acao_id) { erros.troca_id = 'A fatura é de outra ação.'; return; }
      if (!veEquipa(pode) && fatura.colaborador_id !== final.colaborador_id) { erros.troca_id = 'Esta fatura foi lançada por outra pessoa.'; return; }
      const est = estadoPelaFatura(String(fatura.estado ?? ''));
      if ('erro' in est) { erros.troca_id = est.erro; return; }
      if (Object.keys(erros).length || 'erro' in troca || !telefone) return;
      const dia = dataDeLuanda(new Date());
      const ativos = servicos.store.todos('participantes_voucher').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id && r.estado_troca !== 'ANULADA');
      const mec = servicos.store.todos('mecanicas_voucher').find((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id && r.ativo !== false);
      const soma = (l: typeof ativos) => l.reduce((s, r) => s + Number(r.qtd_vouchers ?? 0), 0);
      const lim = erroLimites({ novos: troca.vouchers, jaDoParticipante: soma(ativos.filter((r) => r.telefone === telefone)), jaDoDia: soma(ativos.filter((r) => r.data === dia)),
        limiteParticipante: Number(mec?.limite_vouchers_por_participante ?? 0), maxPorDia: Number(mec?.voucher_max_por_dia ?? 0) });
      if (lim) { ctx.falhar(409, lim); return; }
      const prova = provaDaFoto(vazio(final.origem_cupom) ? null : String(final.origem_cupom), vazio(final.foto_cupom_uri) ? null : String(final.foto_cupom_uri));
      if (!(ORIGENS_CUPOM as readonly string[]).includes(prova.origem)) { erros.origem_cupom = 'Origem da foto inválida.'; return; }
      if (!vazio(final.voucher_numero)) {
        const usadosNaAcao = ativos.flatMap((r) => String(r.voucher_numero ?? '').split(',').filter(Boolean));
        const nums = erroNumerosCupoes({ entrada: String(final.voucher_numero), vouchers: troca.vouchers, usadosNaAcao });
        if ('erro' in nums) { if (nums.status === 409) ctx.falhar(409, nums.erro); else erros.voucher_numero = nums.erro; return; }
        fixar('voucher_numero', nums.numeros.join(','));
      }
      else if (final.numeros_automaticos === true) { // sem números escritos: próximos livres do bloco da loja (o original fica em voucher_numero_auto)
        const loja = String(fatura.loja_nome ?? '').trim().toLowerCase();
        const movimentosDaLoja = servicos.store.todos('movimentos_cupao').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id
          && (String(r.loja_nome ?? '').trim().toLowerCase() === loja || String(r.loja_nome ?? '').trim() === '')).map((r) => ({ id: String(r.id), tipo: String(r.tipo), loja: String(r.loja_nome ?? '').trim().toLowerCase(),
          serie_inicial: String(r.serie_inicial ?? ''), serie_final: String(r.serie_final ?? ''), quantidade: Number(r.quantidade) || 0, cupao_numero: String(r.cupao_numero ?? ''), promotora_id: String(r.promotora_id ?? ''),
          saldo_delta: Number(r.saldo_delta) || 0, anula_movimento_id: String(r.anula_movimento_id ?? ''), talao_ultimo_usado: Number(r.talao_ultimo_usado) || 0, criado_em: String(r.criado_em ?? ''), talao_ajustado_em: String(r.talao_ajustado_em ?? '') }));
        const reservados = servicos.store.todos('pedidos_correcao_cupao').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id && r.status === 'PENDENTE' && !vazio(r.numero_novo)).map((r) => String(r.numero_novo));
        const auto = atribuirNumerosAuto({ movimentosDaLoja, vouchersUsados: ativos.map((r) => String(r.voucher_numero ?? '')), reservados, vouchers: troca.vouchers });
        if ('erro' in auto) { ctx.falhar(auto.status, auto.erro); return; }
        fixar('voucher_numero', auto.numeros.join(',')); fixar('voucher_numero_auto', auto.numeros.join(','));
      }
      fixar('numeros_automaticos', false);
      fixar('editado_supervisor', false); fixar('origem_cupom', prova.origem); fixar('prova_entrega', prova.prova_entrega); fixar('prova_parcial', prova.prova_parcial);
      if (!vazio(final.foto_cupom_uri) && vazio(final.foto_cupom_em)) fixar('foto_cupom_em', new Date().toISOString());
      fixar('telefone', telefone); fixar('nome_completo', String(final.nome_completo).trim());
      fixar('embalagens_lista', JSON.stringify(troca.detalhe)); fixar('qtd_embalagens', troca.embalagens); fixar('qtd_vouchers', troca.vouchers);
      fixar('loja_nome', String(fatura.loja_nome ?? '')); fixar('numero_factura', String(fatura.numero_original ?? ''));
      fixar('data_factura', (fatura.data_fatura as string | null) ?? null); fixar('valor_factura', Number(fatura.valor_kz ?? 0));
      fixar('acao_nome', String(acao.nome ?? '')); fixar('user_id', usuario.id); fixar('estado_troca', est.estado);
      const pessoa = (() => { try { return servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { return null; } })();
      fixar('promotora_nome', String(pessoa?.nome ?? ''));
      const agora = new Date(); fixar('data', dia);
      fixar('hora', new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit', hour12: false }).format(agora));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma troca não se arquiva: anule-a.'); },
  },
  acoes: [
    {
      // Réplica de editar_troca_supervisor: aplica correcao_* (números/loja) com histórico de→para; nada se apaga.
      chave: 'corrigir', rotulo: 'Corrigir troca', icone: 'acao', permissao: 'editar', visivel: (r) => r.estado_troca !== 'ANULADA',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const em = new Date().toISOString();
        const numerosAtuais = vazio(registro.voucher_numero) ? null : String(registro.voucher_numero);
        const outros = servicos.store.todos('participantes_voucher').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === registro.acao_id && r.id !== registro.id && r.estado_troca !== 'ANULADA');
        const res = aplicarCorrecaoTroca({ veEquipa: veEquipa(pode), estado: String(registro.estado_troca ?? ''), vouchers: Number(registro.qtd_vouchers ?? 0), motivo: vazio(registro.correcao_motivo) ? null : String(registro.correcao_motivo),
          numerosAtuais, numerosNovos: vazio(registro.correcao_voucher_numero) ? null : String(registro.correcao_voucher_numero), lojaAtual: vazio(registro.loja_nome) ? null : String(registro.loja_nome),
          lojaNova: vazio(registro.correcao_loja_nome) ? null : String(registro.correcao_loja_nome), usadosPorOutros: outros.flatMap((r) => String(r.voucher_numero ?? '').split(',').filter(Boolean)), por: usuario.nome ?? '', em });
        if ('erro' in res) { falhar(res.status, res.erro); return; }
        const antes = (() => { try { const j: unknown = JSON.parse(String(registro.correcoes_historico ?? '[]')); return Array.isArray(j) ? j : []; } catch { return []; } })(); // tipo-unknown: JSON guardado pelo próprio servidor
        // Troca VALIDA com a entrega ao consumidor já lançada e números alterados: o Base44 reescreve o movimento; aqui o razão é imutável,
        // por isso anula-se a entrega antiga e lança-se outra com os números novos (tudo na mesma transação; se a nova falhar, nada fica).
        const mudouNumeros = res.numeros !== numerosAtuais;
        const entregaAntiga = registro.estado_troca === 'VALIDA' && mudouNumeros ? servicos.store.todos('movimentos_cupao').filter((m) => !m.arquivado && m.empresa_id === usuario.empresa_id && m.tipo === 'ENTREGA_CONSUMIDOR' && m.troca_id === registro.id
          && !servicos.store.todos('movimentos_cupao').some((a) => !a.arquivado && a.tipo === 'ANULACAO' && a.anula_movimento_id === m.id))[0] : undefined;
        if (entregaAntiga) servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: String(registro.acao_id), tipo: 'ANULACAO', anula_movimento_id: String(entregaAntiga.id), motivo: `Correção da troca: ${String(registro.correcao_motivo ?? '').slice(0, 300)}` });
        const atualizada = servicos.registros.atualizar(usuario, 'participantes_voucher', String(registro.id), {}, { porServico: true, definir: {
          voucher_numero: res.numeros, loja_nome: res.loja, editado_supervisor: true, correcoes_historico: JSON.stringify([...antes, ...res.historico]),
          correcao_voucher_numero: null, correcao_loja_nome: null, correcao_motivo: null } });
        if (entregaAntiga && res.numeros) servicos.registros.criar(usuario, 'movimentos_cupao', { acao_id: String(registro.acao_id), tipo: 'ENTREGA_CONSUMIDOR', troca_id: String(registro.id),
          promotora_id: String(entregaAntiga.promotora_id ?? ''), cupao_numero: res.numeros.split(',').join(' ') });
        return atualizada;
      },
    },
    ...(['VALIDA', 'ANULADA'] as const).map((dec): DefAcao => ({
      chave: dec === 'VALIDA' ? 'confirmar' : 'anular', rotulo: dec === 'VALIDA' ? 'Confirmar' : 'Anular', icone: 'acao', permissao: 'editar',
      tom: dec === 'ANULADA' ? 'perigo' : undefined, visivel: (r) => (dec === 'VALIDA' ? r.estado_troca === 'EM_REVISAO' : r.estado_troca !== 'ANULADA'),
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const nota = vazio(registro.motivo_anulacao) ? null : String(registro.motivo_anulacao).trim().slice(0, 500);
        let estadoFatura = '';
        try { estadoFatura = String(servicos.registros.obterNoEscopo(usuario, 'faturas_troca', String(registro.troca_id)).estado ?? ''); } catch { estadoFatura = ''; }
        const e = erroDecidirParticipante({ veEquipa: veEquipa(pode), estado: String(registro.estado_troca ?? ''), anular: dec === 'ANULADA', motivo: nota, estadoFatura });
        if (e) falhar(e.status, e.erro);
        const definir = dec === 'VALIDA' ? { estado_troca: 'VALIDA' }
          : { estado_troca: 'ANULADA', anulado_por_id: usuario.id, anulado_por_nome: usuario.nome, anulado_em: new Date().toISOString(), motivo_anulacao: nota };
        return servicos.registros.atualizar(usuario, 'participantes_voucher', String(registro.id), {}, { porServico: true, definir });
      },
    })),
  ],
});
