import { definirRecurso } from '../../../nucleo/definir.ts';
import { veEquipa } from '../regras.js';
import { avaliarFotoFatura, chaveNumeroFatura, normalizarNumeroFatura, transicaoFaturaPermitida } from '../fatura-troca.ts';

/**
 * Fatura de compra de uma troca (réplica de FaturaTroca): o número é normalizado e a chave de duplicidade calculada no servidor;
 * nasce EM_REVISAO; só a supervisão decide (VALIDA ou ANULADA, anular exige motivo) e quem/quando vêm do servidor.
 * A mesma foto noutra fatura é recusada (409); na mesma fatura, loja e dia fica só a nota. Cada pessoa vê as suas.
 */
export const faturasTroca = definirRecurso({
  nome: 'faturas_troca',
  rotulo: 'Faturas de troca',
  singular: 'Fatura de troca',
  icone: 'lista',
  campoTitulo: 'numero_original',
  ordemPadrao: '-criado_em',
  descricao: 'Faturas de compra apresentadas nas trocas de vouchers, com conferência da supervisão.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'numero_original', rotulo: 'Número da fatura', tipo: 'texto', max: 60, obrigatorio: true, lista: true },
    { nome: 'numero_normalizado', rotulo: 'Número normalizado', tipo: 'texto', max: 60, somenteLeitura: true },
    { nome: 'numero_match', rotulo: 'Chave de duplicidade', tipo: 'texto', max: 60, somenteLeitura: true, filtro: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'nif_loja', rotulo: 'NIF da loja', tipo: 'texto', max: 40 },
    { nome: 'data_fatura', rotulo: 'Data da fatura', tipo: 'data' },
    { nome: 'valor_kz', rotulo: 'Valor (Kz)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'foto_url', rotulo: 'Foto da fatura', tipo: 'texto', max: 500 },
    { nome: 'foto_hash', rotulo: 'Hash da foto', tipo: 'texto', max: 128 },
    { nome: 'promotora_nome', rotulo: 'Promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true, filtro: true },
    { nome: 'dispositivo', rotulo: 'Dispositivo', tipo: 'texto', max: 300 },
    { nome: 'troca_id', rotulo: 'Troca associada', tipo: 'texto', max: 64 },
    { nome: 'estado', rotulo: 'Estado', tipo: 'texto', max: 20, lista: true, filtro: true },
    { nome: 'foto_reutilizada_mesma_fatura', rotulo: 'Foto repetida na mesma fatura', tipo: 'booleano', somenteLeitura: true },
    { nome: 'conferido_por_id', rotulo: 'Conferido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'conferido_por_nome', rotulo: 'Conferido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'conferido_em', rotulo: 'Conferido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_revisao', rotulo: 'Motivo / nota da conferência', tipo: 'texto', max: 500 },
    { nome: 'data', rotulo: 'Data', tipo: 'data' },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 8 },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.id && r.user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, pode, falhar }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if (!veEquipa(pode)) { falhar(403, 'Só a supervisão confere a fatura.'); return; }
        for (const k of ['acao_id', 'numero_original', 'loja_nome', 'foto_hash', 'user_id', 'valor_kz', 'data_fatura']) {
          if (final[k] !== atual[k]) { erros[k] = 'Não se altera depois de lançada.'; }
        }
        if (Object.keys(erros).length) return;
        const novo = String(valores.estado ?? atual.estado);
        if (!transicaoFaturaPermitida(String(atual.estado), novo)) { falhar(422, 'Esta fatura já está decidida.'); return; }
        fixar('estado', novo);
        if (novo !== atual.estado) {
          if (novo === 'ANULADA' && String(final.motivo_revisao ?? '').trim().length < 5) { erros.motivo_revisao = 'Anular exige o motivo (mínimo 5 letras).'; return; }
          fixar('conferido_por_id', usuario.id); fixar('conferido_por_nome', usuario.nome ?? null); fixar('conferido_em', new Date().toISOString());
        }
        return;
      }
      if (!usuario.id) { falhar(401, 'Sessão necessária.'); return; }
      const numero = normalizarNumeroFatura(final.numero_original);
      if (!numero) { erros.numero_original = 'Número da fatura inválido.'; return; }
      let acao: Record<string, unknown>; // tipo-unknown: registo genérico do armazenamento
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id ?? '')); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      const match = chaveNumeroFatura(final.numero_original);
      const doDia = servicos.store.todos('faturas_troca').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id);
      const foto = avaliarFotoFatura({ numero_match: match, foto_hash: final.foto_hash, loja_nome: final.loja_nome, data_fatura: final.data_fatura }, doDia);
      if (foto === 'REUTILIZADA_OUTRA_FATURA') { falhar(409, 'Esta fotografia já foi usada noutra fatura.'); return; }
      fixar('acao_nome', String(acao.nome ?? '')); fixar('numero_normalizado', numero); fixar('numero_match', match);
      fixar('promotora_nome', usuario.nome ?? null); fixar('user_id', usuario.id); fixar('estado', 'EM_REVISAO');
      fixar('foto_reutilizada_mesma_fatura', foto === 'REUTILIZADA_MESMA_FATURA');
      for (const k of ['conferido_por_id', 'conferido_por_nome', 'conferido_em']) fixar(k, null);
    },
  },
});
