import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';

export const PRECO_PANICO_KZ = 15000;
export const BONUS_PROMOTOR_KZ = 5000;
const ESTADOS = [['novo', 'Novo', 'vermelho'], ['atribuido', 'Atribuído', 'amarelo'], ['em_curso', 'Em curso', 'azul'], ['resolvido', 'Resolvido', 'verde'], ['cancelado', 'Cancelado', 'cinza']] as const;
type Valor = string | number | null;

/** Transições permitidas: o estado só avança; cancelar só antes de resolver; resolvido e cancelado são finais. */
const SEGUINTES: Record<string, readonly string[]> = { novo: ['atribuido', 'cancelado'], atribuido: ['em_curso', 'cancelado'], em_curso: ['resolvido', 'cancelado'], resolvido: [], cancelado: [] };
export const transicaoPermitida = (de: string, para: string): boolean => de === para || (SEGUINTES[de]?.includes(para) ?? false);

/**
 * Botão do Pânico (réplica de PanicRequest do Base44, BotaoPanico.jsx): gôndola vazia → pedido com loja, produto e foto
 * obrigatórios (GPS opcional). Preço (15 000 Kz), bónus do promotor (5 000 Kz) e "antes" (40 %) são do servidor, o estado nasce
 * `novo` e o solicitante vem da sessão. Carteira do cliente bloqueada (sem saldo) recusa o pedido (409). Depois de criado, só a
 * gestão (permissão `editar`) o trata (estado, depois, resultado); os outros perfis só criam e leem.
 */
export const pedidosPanico = definirRecurso({
  nome: 'pedidos_panico',
  rotulo: 'Botão do Pânico',
  singular: 'Pedido de pânico',
  icone: 'alerta',
  campoTitulo: 'produto',
  ordemPadrao: '-criado_em',
  descricao: 'Gôndola vazia: um promotor chega ao local em 2 horas.',
  campos: [
    { nome: 'loja_nome', rotulo: 'Loja', tipo: 'texto', obrigatorio: true, max: 160, lista: true },
    { nome: 'produto', rotulo: 'Produto em ruptura', tipo: 'texto', obrigatorio: true, max: 160, lista: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'textoLongo', max: 1000 },
    { nome: 'foto_url', rotulo: 'Foto da gôndola vazia', tipo: 'imagem', obrigatorio: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS.map(([v, r, c]) => op(v, r, c)), padrao: 'novo', lista: true, filtro: true },
    { nome: 'preco_kz', rotulo: 'Preço (Kz)', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: PRECO_PANICO_KZ },
    { nome: 'bonus_promotor_kz', rotulo: 'Bónus do promotor (Kz)', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: BONUS_PROMOTOR_KZ },
    { nome: 'gps_lat', rotulo: 'Latitude', tipo: 'numero', min: -90, max: 90 },
    { nome: 'gps_lng', rotulo: 'Longitude', tipo: 'numero', min: -180, max: 180 },
    { nome: 'antes_pct', rotulo: 'Prateleira antes (%)', tipo: 'inteiro', min: 0, max: 100, somenteLeitura: true, padrao: 40 },
    { nome: 'depois_pct', rotulo: 'Prateleira depois (%)', tipo: 'inteiro', min: 0, max: 100 },
    { nome: 'resultado_kz', rotulo: 'Resultado em vendas (Kz)', tipo: 'inteiro', min: 0, max: 100000000000 },
    { nome: 'promotor_id', rotulo: 'Promotor atribuído', tipo: 'ref', ref: 'colaboradores', secao: 'Resolução' },
    { nome: 'promotor_nome', rotulo: 'Nome do promotor', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Resolução' },
    { nome: 'foto_depois_url', rotulo: 'Foto da gôndola cheia', tipo: 'imagem', secao: 'Resolução' },
    { nome: 'resolvido_em', rotulo: 'Resolvido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Resolução' },
    { nome: 'solicitante_id', rotulo: 'ID de quem pediu', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'solicitante_nome', rotulo: 'Quem pediu', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'solicitante_telefone', rotulo: 'Telefone', tipo: 'texto', max: 40 },
  ],
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'estado' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, pode, falhar, servicos }) {
      const fixar = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      const gestao = pode('editar', 'pedidos_panico');
      if (!atual) {
        const carteira = servicos.store.todos('carteiras_cliente').find((c) => c.cliente_id === (usuario.empresa_id ?? final.empresa_id) && !c.arquivado);
        if (carteira?.estado === 'bloqueado') falhar(409, 'Cliente com saldo zerado: contacte o gestor para reativar a carteira.');
        fixar('estado', 'novo'); fixar('preco_kz', PRECO_PANICO_KZ); fixar('bonus_promotor_kz', BONUS_PROMOTOR_KZ); fixar('antes_pct', 40);
        for (const k of ['depois_pct', 'resultado_kz', 'promotor_id', 'promotor_nome', 'foto_depois_url', 'resolvido_em']) fixar(k, null);
        fixar('solicitante_id', usuario.id); fixar('solicitante_nome', usuario.nome ?? null);
        if (vazio(final.foto_url)) erros.foto_url = 'Tire a foto da gôndola vazia.';
        return;
      }
      // Imutáveis para todos: preço, bónus, "antes" e quem pediu.
      for (const k of ['preco_kz', 'bonus_promotor_kz', 'antes_pct', 'solicitante_id', 'solicitante_nome']) fixar(k, atual[k] as Valor);
      if (!gestao) falhar(403, 'Só a gestão trata o pedido de pânico.');
      for (const k of ['loja_nome', 'produto', 'foto_url', 'resolvido_em']) fixar(k, atual[k] as Valor);
      const de = String(atual.estado); const para = String(final.estado);
      if (!transicaoPermitida(de, para)) falhar(409, `O pedido não pode passar de «${de}» para «${para}».`);
      if (de === 'resolvido' || de === 'cancelado') {
        if (Object.keys(valores).some((k) => final[k] !== atual[k])) falhar(409, 'Um pedido resolvido ou cancelado não se altera.');
        return;
      }
      const promotor = vazio(final.promotor_id) ? null : servicos.store.obter('colaboradores', String(final.promotor_id));
      if (!vazio(final.promotor_id) && (!promotor || promotor.empresa_id !== atual.empresa_id)) erros.promotor_id = 'Promotor inexistente nesta empresa.';
      fixar('promotor_nome', promotor ? String(promotor.nome ?? '') : null);
      if (para !== 'novo' && para !== 'cancelado' && vazio(final.promotor_id)) erros.promotor_id = 'Atribua um promotor ao pedido.';
      if (para === 'resolvido') {
        if (vazio(final.foto_depois_url)) erros.foto_depois_url = 'A foto da gôndola cheia é obrigatória para resolver.';
        if (typeof final.depois_pct !== 'number' || final.depois_pct < 0 || final.depois_pct > 100) erros.depois_pct = 'Indique a % depois (0 a 100).';
        fixar('resolvido_em', new Date().toISOString());
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de pânico não se arquiva: fica no histórico.'); },
  },
});
