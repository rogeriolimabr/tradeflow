import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import type { Valor } from '../../../nucleo/tipos.ts';
import { veEquipa } from '../regras.js';

const ETAPAS = ['AUTH', 'EMPRESA', 'ROLE', 'LOJA', 'CHECK_ID', 'CHECK_EXISTS', 'EMPRESA_MATCH', 'ITEMS', 'BULK_CREATE', 'CONFIRMACAO', 'CONFIRMACAO_COUNT'].map((e) => op(e, e, 'cinza'));
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('SINCRONIZADO', 'Sincronizado', 'verde'), op('FALHA_PERMANENTE', 'Falha permanente', 'vermelho')];

/**
 * Falhas ao guardar stock (réplica de FalhaGuardarStock do Base44): o campo regista o que falhou e a gestão resolve.
 * Protocolo, data, autor e estado inicial vêm sempre do servidor; só a equipa resolve ou muda o estado.
 */
export const falhasStock = definirRecurso({
  nome: 'falhas_stock',
  rotulo: 'Falhas de stock',
  singular: 'Falha de stock',
  icone: 'alerta',
  campoTitulo: 'protocolo_codigo',
  ordemPadrao: '-criado_em',
  descricao: 'Gravações de stock que falharam no telemóvel, com a etapa e o motivo, para a gestão resolver.',
  campos: [
    { nome: 'protocolo_codigo', rotulo: 'Protocolo', tipo: 'texto', max: 40, somenteLeitura: true, lista: true, busca: true },
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'texto', max: 40, somenteLeitura: true, lista: true },
    { nome: 'usuario_nome', rotulo: 'Quem registou', tipo: 'texto', max: 120, somenteLeitura: true, lista: true },
    { nome: 'colaborador_id', rotulo: 'Promotor / repositor', tipo: 'ref', ref: 'colaboradores', somenteLeitura: true, filtro: true },
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'ref', ref: 'lojas', lista: true, filtro: true },
    { nome: 'produto', rotulo: 'Produto', tipo: 'texto', max: 200, lista: true, busca: true },
    { nome: 'ean_bipado', rotulo: 'Código de barras lido', tipo: 'texto', max: 32 },
    { nome: 'check_diario_id', rotulo: 'Ficha do check', tipo: 'ref', ref: 'checks_diarios', filtro: true },
    { nome: 'etapa', rotulo: 'Etapa que falhou', tipo: 'enum', opcoes: ETAPAS, lista: true, filtro: true },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', max: 500, obrigatorio: true, lista: true },
    { nome: 'mensagem_tecnica', rotulo: 'Mensagem técnica', tipo: 'texto', max: 2000 },
    { nome: 'tentativas', rotulo: 'Tentativas', tipo: 'inteiro', min: 1, max: 1000, padrao: 1 },
    { nome: 'status_sincronizacao', rotulo: 'Sincronização', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'ultima_acao', rotulo: 'Última ação', tipo: 'texto', max: 300 },
    { nome: 'responsavel_nome', rotulo: 'Responsável pela resolução', tipo: 'texto', max: 120, somenteLeitura: true },
    { nome: 'resolvido', rotulo: 'Resolvido', tipo: 'booleano', padrao: false, lista: true, filtro: true },
  ],
  pendencias: [{ chave: 'por_resolver', rotulo: 'Falhas por resolver', teste: (r) => !r.resolvido }],
  distribuicoes: [{ titulo: 'Falhas por etapa', campo: 'etapa' }],
  regras: {
    antesDeGravar({ atual, valores, final, usuario, pode }) {
      const equipa = veEquipa(pode);
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      if (!atual) {
        // Criação: identidade, hora e protocolo são do servidor; quem não é equipa não abre a falha já resolvida.
        pondo('protocolo_codigo', `FGS-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`);
        pondo('data_hora', new Date().toISOString());
        pondo('usuario_id', usuario.id); pondo('usuario_nome', String(usuario.nome ?? usuario.id));
        pondo('colaborador_id', usuario.colaborador_id ?? null);
        if (!equipa) { pondo('status_sincronizacao', 'PENDENTE'); pondo('resolvido', false); }
      } else if (!equipa) {
        for (const k of ['status_sincronizacao', 'resolvido']) pondo(k, atual[k]);
      }
      // Resolver: o responsável é quem resolve; resolvida e ainda pendente passa a sincronizada.
      if (final.resolvido && !(atual?.resolvido)) {
        pondo('responsavel_id', usuario.id); pondo('responsavel_nome', String(usuario.nome ?? usuario.id));
        if (final.status_sincronizacao === 'PENDENTE') pondo('status_sincronizacao', 'SINCRONIZADO');
      } else if (!final.resolvido && atual?.resolvido) { pondo('responsavel_id', null); pondo('responsavel_nome', null); }
    },
  },
});
