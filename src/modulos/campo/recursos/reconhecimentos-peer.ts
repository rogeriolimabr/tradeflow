import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, veEquipa } from '../regras.js';
import { errosReconhecimento, erroLimiteReconhecimento } from '../reconhecimento-peer.ts';

/**
 * Reconhecimento entre colegas (réplica de ReconhecimentoPeer/reconhecimentoPeerCampo): quem dá é sempre a ficha de quem está ligado,
 * nunca o pedido; colega, selo e motivo obrigatórios; ninguém se reconhece a si próprio; no máximo 5 por dia e o mesmo colega com o mesmo
 * selo só uma vez por dia. Nomes, dia e hora do servidor; imutável, sem arquivar. Cada um vê o que deu e o que recebeu, a supervisão vê todos.
 */
export const reconhecimentosPeer = definirRecurso({
  nome: 'reconhecimentos_peer',
  rotulo: 'Reconhecimentos entre colegas',
  singular: 'Reconhecimento',
  icone: 'lista',
  campoTitulo: 'selo_nome',
  ordemPadrao: '-data_hora',
  descricao: 'Selos que os colegas dão uns aos outros, com o motivo.',
  campos: [
    { nome: 'de_colaborador_id', rotulo: 'Quem deu', tipo: 'ref', ref: 'colaboradores', somenteLeitura: true, filtro: true },
    { nome: 'de_nome', rotulo: 'De', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'para_colaborador_id', rotulo: 'Colega', tipo: 'ref', ref: 'colaboradores', obrigatorio: true, filtro: true },
    { nome: 'para_nome', rotulo: 'Para', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'selo_codigo', rotulo: 'Código do selo', tipo: 'texto', obrigatorio: true, max: 40, filtro: true },
    { nome: 'selo_nome', rotulo: 'Selo', tipo: 'texto', max: 80, lista: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', obrigatorio: true, max: 500, lista: true },
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo' },
    { nome: 'dia', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, filtro: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.colaborador_id && (r.de_colaborador_id === usuario.colaborador_id || r.para_colaborador_id === usuario.colaborador_id)),
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, falhar } = ctx;
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) { falhar(422, 'Um reconhecimento registado não se altera.'); return; }
      if (!usuario.colaborador_id) { erros.para_colaborador_id = 'O seu acesso não está ligado a uma ficha de colaborador. Peça ao gestor para o ligar.'; return; }
      const de = String(usuario.colaborador_id);
      Object.assign(erros, errosReconhecimento({ deId: de, paraId: String(final.para_colaborador_id ?? ''), seloCodigo: String(final.selo_codigo ?? ''), motivo: String(final.motivo ?? '') }));
      if (Object.keys(erros).length) return;
      let eu, colega;
      try { eu = servicos.registros.obterNoEscopo(usuario, 'colaboradores', de); } catch { eu = null; }
      try { colega = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.para_colaborador_id)); } catch { colega = null; }
      if (!colega) { erros.para_colaborador_id = 'Colega inexistente.'; return; }
      if (!vazio(final.acao_id)) {
        try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      }
      const dia = dataDeLuanda();
      const hoje = servicos.store.todos('reconhecimentos_peer').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.de_colaborador_id === de && r.dia === dia)
        .map((r) => ({ para: String(r.para_colaborador_id), selo: String(r.selo_codigo) }));
      const limite = erroLimiteReconhecimento(hoje, { para: String(final.para_colaborador_id), selo: String(final.selo_codigo) });
      if (limite) { erros.para_colaborador_id = limite; return; }
      fixar('de_colaborador_id', de); fixar('de_nome', String(eu?.nome ?? usuario.nome ?? '')); fixar('para_nome', String(colega.nome ?? ''));
      fixar('motivo', String(final.motivo).trim()); fixar('dia', dia); fixar('data_hora', new Date().toISOString());
      if (vazio(final.selo_nome)) fixar('selo_nome', String(final.selo_codigo));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um reconhecimento registado não se arquiva.'); },
  },
});
