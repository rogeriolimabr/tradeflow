import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { veEquipa } from '../regras.js';
import { erroDeTransicaoPedido } from '../acessos.ts';

const TIPOS = [op('PEDIDO', 'Pedido', 'azul'), op('ALERTA_403', 'Alerta de acesso negado', 'amarelo')];
const ESTADOS = [op('PENDENTE', 'Pendente', 'amarelo'), op('APROVADO', 'Aprovado', 'verde'), op('REJEITADO', 'Rejeitado', 'vermelho'), op('RESOLVIDO', 'Resolvido', 'cinza')];

/**
 * Pedido de acesso (réplica de PedidoAcessoCampo): quem pede é sempre quem está ligado (id, e-mail e nome do servidor), nasce PENDENTE
 * e o mesmo pedido pendente não se repete. Só a gestão o trata, uma só vez, e o servidor regista quem e quando. Não se arquiva.
 * Cada pessoa vê os seus; a supervisão vê todos da empresa.
 */
export const pedidosAcessoCampo = definirRecurso({
  nome: 'pedidos_acesso_campo',
  rotulo: 'Pedidos de acesso',
  singular: 'Pedido de acesso',
  icone: 'lista',
  campoTitulo: 'email',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos de acesso e alertas de acesso negado.',
  campos: [
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'PEDIDO', lista: true, filtro: true },
    { nome: 'rota', rotulo: 'Rota', tipo: 'texto', max: 200 },
    { nome: 'entidade', rotulo: 'Entidade', tipo: 'texto', max: 80 },
    { nome: 'operacao', rotulo: 'Operação', tipo: 'texto', max: 40 },
    { nome: 'motivo', rotulo: 'Motivo', tipo: 'texto', obrigatorio: true, max: 1000, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'PENDENTE', lista: true, filtro: true },
    { nome: 'resolvido_por_id', rotulo: 'Tratado por (id)', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'resolvido_por_nome', rotulo: 'Tratado por', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'resolvido_em', rotulo: 'Tratado em', tipo: 'dataHora', somenteLeitura: true },
  ],
  escopo: (r, { usuario, pode }) => veEquipa(pode) || (!!usuario.id && r.user_id === usuario.id),
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario, falhar }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const k of ['user_id', 'email', 'nome', 'tipo', 'rota', 'entidade', 'operacao', 'motivo']) {
          if (String(final[k] ?? '') !== String(atual[k] ?? '')) { erros[k] = 'O pedido registado não se altera.'; return; }
        }
        const e = erroDeTransicaoPedido(String(atual.status), String(final.status));
        if (e) { erros.status = e; return; }
        fixar('resolvido_por_id', usuario.id ?? null); fixar('resolvido_por_nome', String(usuario.nome ?? '')); fixar('resolvido_em', new Date().toISOString());
        return;
      }
      if (!usuario.id || !usuario.email) { falhar(422, 'A sua conta não tem e-mail; não é possível pedir acesso.'); return; }
      fixar('user_id', usuario.id); fixar('email', String(usuario.email)); fixar('nome', String(usuario.nome ?? ''));
      fixar('motivo', String(final.motivo ?? '').trim()); fixar('status', 'PENDENTE');
      if (!String(final.motivo)) { erros.motivo = 'Indique o motivo.'; return; }
      const repetido = servicos.store.todos('pedidos_acesso_campo').some((r) => !r.arquivado && r.empresa_id === usuario.empresa_id && r.user_id === usuario.id && r.status === 'PENDENTE'
        && String(r.tipo) === String(final.tipo ?? 'PEDIDO') && String(r.rota ?? '') === String(final.rota ?? '') && String(r.entidade ?? '') === String(final.entidade ?? '') && String(r.operacao ?? '') === String(final.operacao ?? ''));
      if (repetido) erros.motivo = 'Já existe um pedido pendente igual.';
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um pedido de acesso não se arquiva.'); },
  },
});
