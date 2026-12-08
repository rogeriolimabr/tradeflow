import type { Valor } from '../../../nucleo/tipos.ts';
import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { veEquipa } from '../regras.js';
import { erroAplicacao, evidenciaForaDoPrazo, falhaAcessoVis } from '../visibilidade.ts';

const TIPOS = [op('GONDOLA', 'Gôndola', 'azul'), op('PONTO_EXTRA', 'Ponto extra', 'verde'), op('DISPLAY', 'Display', 'roxo'), op('CARTAZ', 'Cartaz', 'amarelo'), op('BANDEIRA', 'Bandeira', 'vermelho'), op('OUTRO', 'Outro', 'cinza')];
const SO_SERVIDOR = ['usuario_id', 'usuario_nome', 'data_hora', 'loja_id', 'visita_id', 'operacao_id', 'tipo', 'marca', 'posicao', 'quantidade', 'acao_id', 'material_id'];

/**
 * Aplicação de material na visita de Visibilidade PDV (réplica de Vis_Aplicacao e visSalvarAplicacao): exige módulo ativo e vínculo
 * executor; tipo da lista, quantidade 1–10000, fotografia obrigatória; visita do próprio, da mesma empresa e loja, aceite até 72 h
 * após o check-out; ação, se vier, ativa e da empresa; reenvio com o mesmo operacao_id não duplica (409); a segunda foto
 * (antes/depois) só preenche o campo vazio; autor e hora vêm do servidor.
 */
export const visAplicacoes = definirRecurso({
  nome: 'vis_aplicacoes',
  rotulo: 'Aplicações de material',
  singular: 'Aplicação de material',
  icone: 'visita',
  campoTitulo: 'tipo',
  ordemPadrao: '-data_hora',
  descricao: 'Material de visibilidade instalado na loja durante a visita, com fotografia antes e depois.',
  campos: [
    { nome: 'operacao_id', rotulo: 'Identificador do envio', tipo: 'texto', max: 100, oculto: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', obrigatorio: true, lista: true, filtro: true, busca: true },
    { nome: 'visita_id', rotulo: 'Visita', tipo: 'ref', ref: 'vis_visitas', obrigatorio: true, filtro: true },
    { nome: 'acao_id', rotulo: 'Ação (campanha)', tipo: 'ref', ref: 'acoes_campo', filtro: true },
    { nome: 'material_id', rotulo: 'Material do catálogo', tipo: 'ref', ref: 'vis_materiais' },
    { nome: 'tipo', rotulo: 'Tipo de material', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 120, lista: true, busca: true },
    { nome: 'posicao', rotulo: 'Posição na loja', tipo: 'texto', max: 160 },
    { nome: 'quantidade', rotulo: 'Quantidade', tipo: 'inteiro', min: 1, max: 10000, padrao: 1, lista: true },
    { nome: 'foto_antes', rotulo: 'Foto antes', tipo: 'imagem' },
    { nome: 'foto_depois', rotulo: 'Foto depois', tipo: 'imagem' },
    { nome: 'usuario_id', rotulo: 'Registado por', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'usuario_nome', rotulo: 'Nome de quem registou', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'data_hora', rotulo: 'Registado em', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  unicos: [['operacao_id']],
  escopo: (registro, { usuario, pode }) => veEquipa(pode) || registro.usuario_id === usuario.id,
  distribuicoes: [{ titulo: 'Aplicações por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar(ctx) {
      const { usuario, atual, valores, final, erros, servicos } = ctx;
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (atual) {
        // Segunda foto do mesmo envio (idempotência offline): só preenche o campo de foto vazio; o resto não muda.
        for (const k of SO_SERVIDOR) pondo(k, (atual[k] ?? null) as Valor);
        for (const k of ['foto_antes', 'foto_depois']) if (!vazio(atual[k])) pondo(k, atual[k] as Valor);
        return;
      }
      const falhaDados = erroAplicacao({ tipo: final.tipo, quantidade: final.quantidade, temFoto: !vazio(final.foto_antes) || !vazio(final.foto_depois) });
      if (falhaDados) { erros[falhaDados.campo === 'foto_depois' ? 'foto_depois' : falhaDados.campo] = falhaDados.mensagem; return; }
      const empresa = String(usuario.empresa_id ?? '');
      const configs = servicos.store.todos('vis_config_empresa').filter((r) => !r.arquivado && r.empresa_id === empresa);
      const falha = falhaAcessoVis(configs, servicos.store.todos('vis_membros').filter((r) => !r.arquivado && r.empresa_id === empresa && r.usuario_id === usuario.id && r.ativo === true));
      if (falha === 'modulo') { erros.visita_id = 'Módulo não ativo.'; return; }
      if (falha === 'permissao') { erros.visita_id = 'Sem permissão.'; return; }
      let visita: Record<string, unknown> | null = null; // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      try { visita = servicos.registros.obterNoEscopo(usuario, 'vis_visitas', String(final.visita_id)) as Record<string, unknown>; } catch { /* abaixo */ } // tipo-unknown: registo de visita lido do armazenamento sem tipo fixo
      if (!visita || visita.empresa_id !== empresa || !usuario.colaborador_id || visita.colaborador_id !== usuario.colaborador_id || visita.loja_id !== final.loja_id) { erros.visita_id = 'Visita não encontrada neste âmbito.'; return; }
      if (evidenciaForaDoPrazo(visita.checkout_em)) { erros.visita_id = 'Prazo de sincronização de evidências terminado.'; return; }
      if (!vazio(final.acao_id)) {
        const acao = servicos.store.obter('acoes_campo', String(final.acao_id));
        if (!acao || acao.empresa_id !== empresa || acao.status !== 'ativa') { erros.acao_id = 'Ação não ativa ou não vinculada à empresa.'; return; }
      }
      if (!vazio(final.material_id)) {
        const material = servicos.store.obter('vis_materiais', String(final.material_id));
        if (!material || material.arquivado || material.empresa_id !== empresa || material.ativo === false) { erros.material_id = 'Material não autorizado nesta empresa.'; return; }
      }
      pondo('marca', vazio(final.marca) ? null : String(final.marca).trim());
      pondo('quantidade', final.quantidade === undefined || final.quantidade === null || final.quantidade === '' ? 1 : Number(final.quantidade));
      pondo('usuario_id', usuario.id); pondo('usuario_nome', usuario.nome ?? null); pondo('data_hora', new Date().toISOString());
    },
  },
});
