import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/permissoes.ts';
import { ANTES_PERCENT, BONUS_PROMOTOR_KZ, PRECO_PANICO_KZ, carteiraBloqueiaPanico, percentValida, transicaoPermitida } from '../panico.ts';

const SO_SERVIDOR = ['cliente_nome', 'manager_id', 'manager_name', 'price_charged', 'promoter_bonus', 'before_percent', 'resolved_at'] as const;

/**
 * Pedido do Botão do Pânico (réplica de PanicRequest do Base44, BotaoPanico.jsx): o gerente da loja reporta uma ruptura com foto
 * da gôndola vazia. Nasce `novo`; quem pede, valor cobrado (15.000 Kz) e bónus (5.000 Kz) vêm do servidor. Cliente com carteira
 * bloqueada não pode ativar o pânico. Só a gestão atribui, avança e resolve; o estado só avança (cancelar só antes de resolver).
 */
export const pedidosPanico = definirRecurso({
  nome: 'pedidos_panico',
  rotulo: 'Botão do Pânico',
  singular: 'Pedido de pânico',
  icone: 'acao',
  campoTitulo: 'produto',
  ordemPadrao: '-criado_em',
  descricao: 'Gôndola vazia: o gerente pede um promotor no local com foto da ruptura.',
  campos: [
    { nome: 'loja_id', rotulo: 'Loja', tipo: 'texto', max: 80 },
    { nome: 'loja_nome', rotulo: 'Nome da loja', tipo: 'texto', obrigatorio: true, max: 160, lista: true },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'produto', rotulo: 'Produto em ruptura', tipo: 'texto', obrigatorio: true, max: 160, lista: true },
    { nome: 'descricao', rotulo: 'Descrição do problema', tipo: 'textoLongo', max: 1000 },
    { nome: 'photo_url', rotulo: 'Foto da gôndola vazia', tipo: 'imagem', obrigatorio: true },
    { nome: 'photo_after_url', rotulo: 'Foto da gôndola cheia', tipo: 'imagem', secao: 'Resolução' },
    { nome: 'manager_id', rotulo: 'ID do gerente', tipo: 'texto', somenteLeitura: true, max: 80, oculto: true },
    { nome: 'manager_name', rotulo: 'Gerente', tipo: 'texto', somenteLeitura: true, max: 120, lista: true },
    { nome: 'manager_phone', rotulo: 'Telefone do gerente', tipo: 'texto', max: 40 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('novo', 'Novo', 'vermelho'), op('atribuido', 'Atribuído', 'amarelo'), op('em_curso', 'Em curso', 'azul'), op('resolvido', 'Resolvido', 'verde'), op('cancelado', 'Cancelado', 'cinza')], padrao: 'novo', lista: true, filtro: true },
    { nome: 'assigned_promoter_id', rotulo: 'Promotor atribuído', tipo: 'ref', ref: 'colaboradores', secao: 'Resolução' },
    { nome: 'assigned_promoter_name', rotulo: 'Nome do promotor', tipo: 'texto', somenteLeitura: true, max: 120, secao: 'Resolução' },
    { nome: 'price_charged', rotulo: 'Valor cobrado (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: PRECO_PANICO_KZ },
    { nome: 'promoter_bonus', rotulo: 'Bónus do promotor (Kz)', tipo: 'inteiro', somenteLeitura: true, padrao: BONUS_PROMOTOR_KZ },
    { nome: 'gps_lat', rotulo: 'Latitude', tipo: 'numero', min: -90, max: 90 },
    { nome: 'gps_lng', rotulo: 'Longitude', tipo: 'numero', min: -180, max: 180 },
    { nome: 'before_percent', rotulo: '% antes', tipo: 'numero', somenteLeitura: true, padrao: ANTES_PERCENT, secao: 'Resolução' },
    { nome: 'after_percent', rotulo: '% depois', tipo: 'numero', min: 0, max: 100, secao: 'Resolução' },
    { nome: 'resultado_kz', rotulo: 'Resultado em vendas (Kz)', tipo: 'inteiro', min: 0, max: 100000000000, secao: 'Resolução' },
    { nome: 'notes', rotulo: 'Notas', tipo: 'textoLongo', max: 1000, secao: 'Resolução' },
    { nome: 'resolved_at', rotulo: 'Resolvido em', tipo: 'dataHora', somenteLeitura: true, secao: 'Resolução' },
  ],
  distribuicoes: [{ titulo: 'Pedidos por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos, falhar }) {
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      const admin = ehAdmin(usuario);
      if (!atual) {
        const clienteId = admin && !vazio(final.cliente_id) ? String(final.cliente_id) : (usuario.empresa_id ?? null);
        fixar('cliente_id', clienteId);
        const cliente = clienteId ? servicos.store.obter('empresas', clienteId) : null;
        fixar('cliente_nome', String(cliente?.nome ?? ''));
        // Carteira bloqueada (sem saldo): o Base44 desativa o botão; aqui o servidor recusa.
        const carteira = clienteId ? servicos.store.todos('carteiras_cliente').find((c) => c.cliente_id === clienteId && !c.arquivado) : null;
        if (carteiraBloqueiaPanico(carteira)) falhar(409, 'Cliente com saldo zerado — contacte o gestor para reativar.');
        fixar('manager_id', usuario.id); fixar('manager_name', usuario.nome ?? usuario.id);
        fixar('status', 'novo'); fixar('price_charged', PRECO_PANICO_KZ); fixar('promoter_bonus', BONUS_PROMOTOR_KZ); fixar('before_percent', ANTES_PERCENT);
        for (const k of ['assigned_promoter_id', 'assigned_promoter_name', 'photo_after_url', 'after_percent', 'resultado_kz', 'notes', 'resolved_at']) fixar(k, null);
        return;
      }
      // Quem pediu, cliente, loja, produto, foto e valores não mudam; só a gestão (permissão de editar) trata o pedido.
      for (const k of [...SO_SERVIDOR, 'cliente_id', 'loja_id', 'loja_nome', 'produto', 'photo_url']) if (k !== 'resolved_at') fixar(k, atual[k] as string | number | null);
      if (!transicaoPermitida(String(atual.status), String(final.status))) falhar(409, `O pedido não pode passar de «${String(atual.status)}» para «${String(final.status)}».`);
      if (atual.status === 'resolvido' || atual.status === 'cancelado') {
        if (Object.keys(valores).some((k) => k !== 'resolved_at' && final[k] !== atual[k])) falhar(409, 'Um pedido resolvido ou cancelado não se altera.');
        return;
      }
      if (final.status !== 'novo' && final.status !== 'cancelado' && vazio(final.assigned_promoter_id)) erros.assigned_promoter_id = 'Atribua um promotor ao pedido.';
      const promotor = vazio(final.assigned_promoter_id) ? null : servicos.store.obter('colaboradores', String(final.assigned_promoter_id));
      if (!vazio(final.assigned_promoter_id) && !promotor) erros.assigned_promoter_id = 'Promotor inexistente.';
      fixar('assigned_promoter_name', String(promotor?.nome ?? ''));
      if (final.status === 'resolvido') {
        if (vazio(final.photo_after_url)) erros.photo_after_url = 'A foto da gôndola cheia é obrigatória para resolver.';
        if (!percentValida(final.after_percent)) erros.after_percent = 'Indique a % depois (0 a 100).';
        if (atual.status !== 'resolvido') fixar('resolved_at', new Date().toISOString());
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de pânico não se arquiva: fica no histórico.'); },
  },
});
