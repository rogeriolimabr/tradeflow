import type { DefAcao, Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { decidirFatura, erroConferirFatura, errosFatura, normalizarNumeroFatura, numeroMatchFatura } from '../fatura-troca.ts';
import type { FaturaAnterior } from '../fatura-troca.ts';

const ESTADOS = [op('VALIDA', 'Válida', 'verde'), op('EM_REVISAO', 'Em revisão', 'amarelo'), op('ANULADA', 'Anulada', 'vermelho')];
const SO_SERVIDOR = ['estado', 'numero_normalizado', 'numero_match', 'acao_nome', 'promotora_nome', 'user_id', 'foto_reutilizada_mesma_fatura', 'conferido_por_id', 'conferido_por_nome', 'conferido_em', 'motivo_revisao', 'data', 'hora'];

/**
 * Fatura de uma troca de vouchers (réplica de FaturaTroca): a promotora lança número, loja, data, valor e foto (hash SHA-256);
 * nasce EM_REVISAO com número normalizado/chave de duplicidade, dia, hora e nomes do servidor. Mesmo número noutra compra da ação → 409;
 * mesma compra (loja e dia) repete-se e, com a mesma foto, fica marcada para a supervisão. Só a supervisão confere (VALIDA) ou anula
 * (motivo ≥5), uma só vez; a fatura não se edita nem se arquiva. A leitura por IA e a ligação ao participante ficam para depois.
 */
export const faturasTroca = definirRecurso({
  nome: 'faturas_troca',
  rotulo: 'Faturas de troca',
  singular: 'Fatura de troca',
  icone: 'etiqueta',
  campoTitulo: 'numero_original',
  ordemPadrao: '-criado_em',
  descricao: 'Faturas que sustentam as trocas de vouchers; a supervisão confere ou anula.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'numero_original', rotulo: 'Número da fatura', tipo: 'texto', max: 60, obrigatorio: true, lista: true },
    { nome: 'numero_normalizado', rotulo: 'Número normalizado', tipo: 'texto', max: 60, somenteLeitura: true },
    { nome: 'numero_match', rotulo: 'Chave de duplicidade', tipo: 'texto', max: 60, somenteLeitura: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'nif_loja', rotulo: 'NIF da loja', tipo: 'texto', max: 30 },
    { nome: 'data_fatura', rotulo: 'Data da fatura', tipo: 'data', lista: true },
    { nome: 'valor_kz', rotulo: 'Valor (Kz)', tipo: 'numero', min: 0, padrao: 0, lista: true },
    { nome: 'foto_url', rotulo: 'Foto da fatura', tipo: 'texto', max: 500 },
    { nome: 'foto_hash', rotulo: 'Hash da foto', tipo: 'texto', max: 64 },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'dispositivo', rotulo: 'Dispositivo', tipo: 'texto', max: 300 },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'EM_REVISAO', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'foto_reutilizada_mesma_fatura', rotulo: 'Foto repetida (mesma compra)', tipo: 'booleano', padrao: false, somenteLeitura: true },
    { nome: 'conferido_por_id', rotulo: 'Conferido por (id)', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'conferido_por_nome', rotulo: 'Conferido por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'conferido_em', rotulo: 'Conferido em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'motivo_revisao', rotulo: 'Motivo / nota', tipo: 'texto', max: 500, ajuda: 'Motivo da recusa ou nota da conferência (preencher antes de conferir ou anular).' },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 8, somenteLeitura: true },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Faturas por estado', campo: 'estado' }],
  pendencias: [{ chave: 'por_conferir', rotulo: 'Faturas de troca por conferir', teste: (r) => r.estado === 'EM_REVISAO' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) { // a fatura fica como foi lançada; só a nota se escreve, pela supervisão e enquanto em revisão
        for (const k of Object.keys(valores)) {
          if (k === 'motivo_revisao' && veEquipa(pode) && atual.estado === 'EM_REVISAO') continue;
          fixar(k, atual[k] ?? null);
        }
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      for (const k of SO_SERVIDOR) fixar(k, null);
      Object.assign(erros, errosFatura({ numero: vazio(final.numero_original) ? null : String(final.numero_original), loja: vazio(final.loja_nome) ? null : String(final.loja_nome),
        valorKz: final.valor_kz, fotoHash: vazio(final.foto_hash) ? null : String(final.foto_hash), dataFatura: vazio(final.data_fatura) ? null : String(final.data_fatura) }));
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa = null;
      try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
      if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      if (Object.keys(erros).length) return;
      const numero = String(final.numero_original).trim();
      const match = numeroMatchFatura(numero);
      const dataFatura = vazio(final.data_fatura) ? null : String(final.data_fatura);
      const hash = vazio(final.foto_hash) ? null : String(final.foto_hash).toLowerCase();
      const anteriores = servicos.store.todos('faturas_troca').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.acao_id === final.acao_id) as unknown as FaturaAnterior[]; // tipo-unknown: linha do armazenamento lida como FaturaAnterior
      const d = decidirFatura({ numeroMatch: match, loja: String(final.loja_nome), dataFatura, fotoHash: hash }, anteriores);
      if (d.erro) { erros.numero_original = d.erro; return; }
      fixar('numero_original', numero); fixar('numero_normalizado', normalizarNumeroFatura(numero)); fixar('numero_match', match);
      fixar('foto_hash', hash); fixar('foto_reutilizada_mesma_fatura', d.fotoReutilizada);
      if (vazio(final.valor_kz)) fixar('valor_kz', 0);
      fixar('estado', 'EM_REVISAO'); fixar('acao_nome', String(acao.nome ?? '')); fixar('promotora_nome', String(pessoa.nome ?? '')); fixar('user_id', usuario.id);
      const agora = new Date(); fixar('data', dataDeLuanda(agora));
      fixar('hora', new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit', hour12: false }).format(agora));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma fatura não se arquiva: anule-a.'); },
  },
  acoes: [
    ...(['VALIDA', 'ANULADA'] as const).map((dec): DefAcao => ({
      chave: dec === 'VALIDA' ? 'conferir' : 'anular', rotulo: dec === 'VALIDA' ? 'Conferir' : 'Anular', icone: 'acao', permissao: 'editar',
      tom: dec === 'ANULADA' ? 'perigo' : undefined, visivel: (r) => r.estado === 'EM_REVISAO',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const nota = vazio(registro.motivo_revisao) ? null : String(registro.motivo_revisao).trim().slice(0, 500);
        const e = erroConferirFatura({ veEquipa: veEquipa(pode), estado: String(registro.estado ?? ''), anular: dec === 'ANULADA', motivo: nota });
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'faturas_troca', String(registro.id), {}, { porServico: true, definir: {
          estado: dec, conferido_por_id: usuario.id, conferido_por_nome: usuario.nome, conferido_em: new Date().toISOString(), motivo_revisao: nota,
        } });
      },
    })),
  ],
});
