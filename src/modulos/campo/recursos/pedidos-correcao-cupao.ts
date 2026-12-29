import type { DefAcao } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { reemitirEntregaDaTroca } from '../entrega-troca.ts';
import { aplicarPedidoNaTroca, erroDecidirCorrecao, errosPedidoCorrecao, lojaAtribuida } from '../correcao-cupao.ts';

const MOTIVOS = [op('NUMERO_ILEGIVEL', 'Número ilegível', 'amarelo'), op('CUPOM_DANIFICADO', 'Cupão danificado', 'vermelho'), op('ENGANO_COPIAR', 'Engano ao copiar', 'azul'), op('OUTRO', 'Outro', 'cinza')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('RECUSADO', 'Recusado', 'vermelho')];
const SO_SERVIDOR = ['status', 'decidido_por_id', 'decidido_por_nome', 'decidido_em', 'motivo_decisao', 'solicitado_em', 'data', 'acao_nome', 'colaborador_nome'];

/**
 * Pedido de correção do número de um cupão (réplica de PedidoCorrecaoCupao / pedir_revisao_numero e decidir_pedido_correcao do Base44):
 * a promotora pede (número anterior com 5 dígitos, novo vazio ou com 5, motivo; «Outro» exige detalhe) para uma loja que lhe está atribuída
 * na ação; nasce PENDENTE; o mesmo pedido pendente no mesmo dia não se duplica; só a supervisão decide, uma só vez. Com `participante_id` (a troca),
 * aprovar troca o número anterior pelo novo na troca (histórico de→para; 409 se já corrigido ou repetido) e recusar uma troca ainda
 * EM_REVISAO anula-a, como o Base44; aprovar liberta a troca em revisão (VALIDA) se a fatura já está conferida, e recusar anula também a fatura ainda por conferir, se não houver outra troca ativa nela; a emissão do movimento de cupões fica para a entrega.
 */
export const pedidosCorrecaoCupao = definirRecurso({
  nome: 'pedidos_correcao_cupao',
  rotulo: 'Pedidos de correção de cupões',
  singular: 'Pedido de correção de cupão',
  icone: 'etiqueta',
  campoTitulo: 'numero_anterior',
  ordemPadrao: '-criado_em',
  descricao: 'A promotora pede para corrigir o número de um cupão; a supervisão aprova ou recusa.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'participante_id', rotulo: 'Troca', tipo: 'ref', ref: 'participantes_voucher', ajuda: 'A troca onde está o número a corrigir; sem ela o pedido só fica registado.' },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'colaborador_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'numero_anterior', rotulo: 'Número atual', tipo: 'texto', max: 5, obrigatorio: true, lista: true },
    { nome: 'numero_novo', rotulo: 'Número novo', tipo: 'texto', max: 5, lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'enum', opcoes: MOTIVOS, obrigatorio: true, filtro: true },
    { nome: 'detalhe', rotulo: 'Detalhe', tipo: 'texto', max: 500 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'solicitado_em', rotulo: 'Pedido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'decidido_por_id', rotulo: 'Decidido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'decidido_por_nome', rotulo: 'Decidido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'decidido_em', rotulo: 'Decidido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_decisao', rotulo: 'Nota da decisão', tipo: 'texto', max: 500, ajuda: 'A nota do supervisor ao aprovar ou recusar.' },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }],
  pendencias: [{ chave: 'por_decidir', rotulo: 'Correções de cupões por decidir', teste: (r) => r.status === 'PENDENTE' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // o pedido fica como foi feito; só a nota da decisão se escreve, pela supervisão e enquanto pendente
        for (const k of Object.keys(valores)) {
          if (k === 'motivo_decisao' && veEquipa(pode) && atual.status === 'PENDENTE') continue;
          fixar(k, (atual[k] as string | null | undefined) ?? null);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('status', 'PENDENTE');
      fixar('motivo', String(final.motivo ?? '').trim().toUpperCase());
      Object.assign(erros, errosPedidoCorrecao({ motivo: String(final.motivo ?? ''), detalhe: vazio(final.detalhe) ? null : String(final.detalhe),
        numeroAnterior: vazio(final.numero_anterior) ? null : String(final.numero_anterior), numeroNovo: vazio(final.numero_novo) ? null : String(final.numero_novo), loja: vazio(final.loja_nome) ? null : String(final.loja_nome) }));
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (Object.keys(erros).length) return;
      if (!veEquipa(pode)) {
        const pontos = servicos.store.todos('alocacoes_acao').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id
          && r.pessoa_id === final.colaborador_id && r.status === 'ATIVA' && !r.substituido_por_alocacao_id).map((r) => (vazio(r.ponto_principal) ? null : String(r.ponto_principal)));
        if (!lojaAtribuida(String(final.loja_nome), pontos)) { erros.loja_nome = 'Esta loja não está atribuída à sua conta nesta ação.'; return; }
      }
      if (!vazio(final.participante_id)) {
        let troca;
        try { troca = servicos.registros.obterNoEscopo(usuario, 'participantes_voucher', String(final.participante_id)); } catch { erros.participante_id = 'Troca inexistente.'; return; }
        if (troca.acao_id !== final.acao_id) { erros.participante_id = 'A troca é de outra ação.'; return; }
        if (troca.estado_troca === 'ANULADA') { erros.participante_id = 'A troca está anulada.'; return; }
        if (!veEquipa(pode) && troca.colaborador_id !== final.colaborador_id) { erros.participante_id = 'Esta troca foi lançada por outra pessoa.'; return; }
        if (!String(troca.voucher_numero ?? '').split(',').includes(String(final.numero_anterior).trim())) { erros.numero_anterior = 'Este número não está na troca.'; return; }
      }
      const repetido = servicos.store.todos('pedidos_correcao_cupao').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.status === 'PENDENTE' && r.data === dataDeLuanda()
        && r.acao_id === final.acao_id && r.colaborador_id === final.colaborador_id && r.numero_anterior === String(final.numero_anterior).trim() && String(r.numero_novo ?? '') === String(final.numero_novo ?? '').trim()
        && String(r.loja_nome).trim().toLowerCase() === String(final.loja_nome).trim().toLowerCase());
      if (repetido) { erros.numero_anterior = 'Já existe um pedido pendente igual hoje.'; return; }
      fixar('acao_nome', String(acao.nome ?? '')); fixar('colaborador_nome', String(pessoa.nome ?? ''));
      fixar('numero_anterior', String(final.numero_anterior).trim()); fixar('numero_novo', vazio(final.numero_novo) ? null : String(final.numero_novo).trim());
      fixar('solicitado_em', new Date().toISOString()); fixar('data', dataDeLuanda());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de correção não se arquiva.'); },
  },
  acoes: [
    ...(['APROVADO', 'RECUSADO'] as const).map((dec): DefAcao => ({
      chave: dec === 'APROVADO' ? 'aprovar' : 'recusar', rotulo: dec === 'APROVADO' ? 'Aprovar' : 'Recusar', icone: 'acao', permissao: 'editar',
      tom: dec === 'RECUSADO' ? 'perigo' : undefined, visivel: (r) => r.status === 'PENDENTE',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroDecidirCorrecao({ veEquipa: veEquipa(pode), estado: String(registro.status ?? '') });
        if (e) falhar(e.status, e.erro);
        const nota = vazio(registro.motivo_decisao) ? null : String(registro.motivo_decisao).trim().slice(0, 500);
        if (!vazio(registro.participante_id)) {
          const troca = servicos.registros.obterNoEscopo(usuario, 'participantes_voucher', String(registro.participante_id));
          const em = new Date().toISOString();
          if (dec === 'APROVADO') {
            const outros = servicos.store.todos('participantes_voucher').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === troca.acao_id && r.id !== troca.id && r.estado_troca !== 'ANULADA');
            const res = aplicarPedidoNaTroca({ estadoTroca: String(troca.estado_troca ?? ''), numerosAtuais: vazio(troca.voucher_numero) ? null : String(troca.voucher_numero), numeroAnterior: String(registro.numero_anterior),
              numeroNovo: vazio(registro.numero_novo) ? null : String(registro.numero_novo), usadosPorOutros: outros.flatMap((r) => String(r.voucher_numero ?? '').split(',').filter(Boolean)),
              motivo: `${String(registro.motivo)}${nota ? `: ${nota}` : ''}`, por: usuario.nome ?? '', em });
            if ('erro' in res) { falhar(res.status, res.erro); return; }
            const antes = (() => { try { const j: unknown = JSON.parse(String(troca.correcoes_historico ?? '[]')); return Array.isArray(j) ? j : []; } catch { return []; } })(); // tipo-unknown: JSON guardado pelo próprio servidor
            const fatura = (() => { try { return servicos.registros.obterNoEscopo(usuario, 'faturas_troca', String(troca.troca_id)); } catch { return null; } })();
            // a troca em revisão fica livre (VALIDA) assim que o número é corrigido, se a fatura já foi conferida; senão espera pela conferência
            const liberta = troca.estado_troca === 'EM_REVISAO' && fatura?.estado === 'VALIDA';
            const entrega = reemitirEntregaDaTroca({ usuario, servicos, troca, numerosAtuais: vazio(troca.voucher_numero) ? null : String(troca.voucher_numero), numerosNovos: res.numeros, motivo: `pedido aprovado (${String(registro.motivo)})` });
            servicos.registros.atualizar(usuario, 'participantes_voucher', String(troca.id), {}, { porServico: true, definir: { voucher_numero: res.numeros, editado_supervisor: true, correcoes_historico: JSON.stringify([...antes, res.historico]), ...(liberta ? { estado_troca: 'VALIDA' } : {}) } });
            entrega.depois();
          } else if (troca.estado_troca === 'EM_REVISAO') { // pré-confirmação: recusar a correção anula a troca
            servicos.registros.atualizar(usuario, 'participantes_voucher', String(troca.id), {}, { porServico: true, definir: { estado_troca: 'ANULADA', anulado_por_id: usuario.id, anulado_por_nome: usuario.nome, anulado_em: em, motivo_anulacao: `Revisão recusada: ${nota ?? 'recusada pelo supervisor'}`.slice(0, 500) } });
            let fatura = null; // a fatura ainda por conferir cai com a troca; uma já conferida não se mexe
            try { fatura = servicos.registros.obterNoEscopo(usuario, 'faturas_troca', String(troca.troca_id)); } catch { fatura = null; }
            const outraTrocaAtiva = servicos.store.todos('participantes_voucher').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.troca_id === troca.troca_id && r.id !== troca.id && r.estado_troca !== 'ANULADA'); // a fatura pode ter várias trocas: só cai com a última
            if (fatura?.estado === 'EM_REVISAO' && !outraTrocaAtiva) servicos.registros.atualizar(usuario, 'faturas_troca', String(fatura.id), {}, { porServico: true, definir: { estado: 'ANULADA', conferido_por_id: usuario.id, conferido_por_nome: usuario.nome, conferido_em: em, motivo_revisao: `Correção de cupão recusada: ${nota ?? 'recusada pelo supervisor'}`.slice(0, 500) } });
          }
        }
        return servicos.registros.atualizar(usuario, 'pedidos_correcao_cupao', String(registro.id), {}, { porServico: true, definir: {
          status: dec, decidido_por_id: usuario.id, decidido_por_nome: usuario.nome, decidido_em: new Date().toISOString(), motivo_decisao: nota ?? (dec === 'APROVADO' ? 'Aprovado' : null),
        } });
      },
    })),
  ],
});
