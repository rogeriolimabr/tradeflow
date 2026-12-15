import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador, veEquipa } from '../regras.js';
import { erroConfirmarZero, erroCorrigirContagem, erroQuantidadeContada, motivoDaContagem, motivosDoLote } from '../estoque-loja.ts';

/**
 * Contagem de stock da loja (réplica de ContagemStockCampo do Base44): produto contado numa loja da ação, em unidades inteiras.
 * Quantidade com decimais fica a confirmar (motivo DECIMAL) e sai dos totais; ação, promotora, hora e marcação vêm do servidor.
 * A promotora corrige as suas só no próprio dia; depois só a supervisão. Não se arquiva.
 */
export const contagensStockCampo = definirRecurso({
  nome: 'contagens_stock_campo',
  rotulo: 'Contagens de stock',
  singular: 'Contagem de stock',
  icone: 'caixa',
  campoTitulo: 'produto',
  ordemPadrao: '-data',
  descricao: 'Contagens de stock por loja e produto feitas pelas promotoras nas ações.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true, filtro: true },
    { nome: 'ponto_id', rotulo: 'Ponto da ação', tipo: 'ref', ref: 'pontos_acao', filtro: true },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', lista: true, filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'promotora_user_id', rotulo: 'Acesso da promotora', tipo: 'texto', max: 64, somenteLeitura: true, oculto: true },
    { nome: 'produto', rotulo: 'Produto', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'quantidade', rotulo: 'Quantidade (unidades)', tipo: 'numero', min: 0, padrao: 0, lista: true },
    { nome: 'frente_un', rotulo: 'Frentes na prateleira', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'a_confirmar', rotulo: 'A confirmar', tipo: 'booleano', padrao: false, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'a_confirmar_motivo', rotulo: 'Motivo a confirmar', tipo: 'enum', opcoes: [op('ZERO', 'Tudo a zero', 'amarelo'), op('DECIMAL', 'Quantidade decimal', 'amarelo')], somenteLeitura: true },
    { nome: 'zero_confirmado_por', rotulo: 'Zero confirmado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'zero_confirmado_em', rotulo: 'Zero confirmado em', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'foto_uri', rotulo: 'Foto da prateleira', tipo: 'texto', max: 500 },
    { nome: 'data', rotulo: 'Dia', tipo: 'data', lista: true, filtro: true },
    { nome: 'hora', rotulo: 'Hora', tipo: 'texto', max: 5, somenteLeitura: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: [op('PROMOTORA', 'Promotora', 'azul'), op('PEDIDO_DONO', 'Pedido do dono', 'roxo')], padrao: 'PROMOTORA' },
    { nome: 'origem_foto', rotulo: 'Origem da foto', tipo: 'enum', opcoes: [op('CAMARA', 'Câmara', 'verde'), op('GALERIA', 'Galeria (a validar)', 'amarelo')], padrao: 'CAMARA' },
  ],
  escopo: escopoDoColaborador,
  pendencias: [{ chave: 'a_confirmar', rotulo: 'Contagens a confirmar', teste: (r) => r.a_confirmar === true }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario, pode } = ctx;
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of ['acao_id', 'colaborador_id', 'data', 'ponto_id']) if (k in valores && valores[k] !== atual[k]) { erros[k] = 'Não se altera depois de criado.'; return; }
        const e = erroCorrigirContagem({ veEquipa: veEquipa(pode), dataContagem: String(atual.data ?? ''), hoje: dataDeLuanda() });
        if (e) { erros.data = e; return; }
      } else { const e = fixarColaborador(ctx); if (e) { erros.colaborador_id = e; return; } }
      const q = vazio(final.quantidade) ? null : Number(final.quantidade);
      const eq = erroQuantidadeContada(q);
      if (eq) { erros.quantidade = eq; return; }
      if (!vazio(final.produto)) fixar('produto', String(final.produto).trim());
      if (!vazio(final.loja_nome)) fixar('loja_nome', String(final.loja_nome).trim());
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      if (!vazio(final.ponto_id)) {
        let p = null;
        try { p = servicos.registros.obterNoEscopo(usuario, 'pontos_acao', String(final.ponto_id)); } catch { p = null; }
        if (!p) { erros.ponto_id = 'Ponto inexistente.'; return; }
      }
      const motivo = motivoDaContagem(q as number);
      fixar('a_confirmar', motivo !== null); fixar('a_confirmar_motivo', motivo);
      fixar('acao_nome', String(acao.nome ?? ''));
      if (atual) { for (const k of ['promotora_nome', 'promotora_user_id', 'hora', 'zero_confirmado_por', 'zero_confirmado_em']) fixar(k, (atual[k] as string | null | undefined) ?? null); return; }
      let pessoa = null;
      if (!vazio(final.colaborador_id)) {
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      }
      fixar('promotora_nome', pessoa ? String(pessoa.nome ?? '') : usuario.nome ?? null);
      fixar('promotora_user_id', usuario.id ?? null);
      fixar('data', dataDeLuanda());
      fixar('hora', new Date().toLocaleTimeString('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit', hour12: false }));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma contagem de stock não se arquiva.'); },
  },
  acoes: [
    // Avalia o lote (mesma ação, loja, promotora e dia): tudo a zero ⇒ todas ficam a confirmar com motivo ZERO.
    { chave: 'avaliar_lote', rotulo: 'Avaliar lote da loja', icone: 'acao', permissao: 'editar',
      executar: ({ registro, usuario, servicos }) => {
        const lote = servicos.store.todos('contagens_stock_campo').filter((r) => !r.arquivado && r.empresa_id === usuario.empresa_id
          && r.acao_id === registro.acao_id && r.loja_nome === registro.loja_nome && r.colaborador_id === registro.colaborador_id && r.data === registro.data);
        const motivos = motivosDoLote(lote.map((r) => ({ id: String(r.id), quantidade: Number(r.quantidade) })));
        for (const r of lote) {
          if (!vazio(r.zero_confirmado_em)) continue; // já confirmada pela supervisão: não se desfaz (#250)
          const m = motivos[String(r.id)] ?? null;
          servicos.registros.atualizar(usuario, 'contagens_stock_campo', String(r.id), {}, { porServico: true, definir: { a_confirmar: m !== null, a_confirmar_motivo: m } });
        }
        return servicos.registros.obterNoEscopo(usuario, 'contagens_stock_campo', String(registro.id));
      } },
    { chave: 'confirmar_zero', rotulo: 'Confirmar tudo a zero', icone: 'acao', permissao: 'editar', visivel: (r) => r.a_confirmar_motivo === 'ZERO',
      executar: ({ registro, usuario, servicos, pode, falhar }) => {
        const e = erroConfirmarZero({ veEquipa: veEquipa(pode), motivo: vazio(registro.a_confirmar_motivo) ? null : String(registro.a_confirmar_motivo) });
        if (e) falhar(e.status, e.erro);
        return servicos.registros.atualizar(usuario, 'contagens_stock_campo', String(registro.id), {}, { porServico: true, definir: { a_confirmar: false, a_confirmar_motivo: null, zero_confirmado_por: usuario.nome ?? usuario.id ?? null, zero_confirmado_em: new Date().toISOString() } });
      } },
  ],
});
