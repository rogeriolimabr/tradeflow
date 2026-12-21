import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { consumirLimite, validarTipoUso, ErroLimiteAssistente, type RegistoUso } from '../limite-assistente.ts';

/**
 * Uso do assistente (réplica de UsoAssistente/consumirLimiteAssistente do Base44): cada pedido ao assistente é uma linha
 * (livro de usos), do próprio utilizador e do dia UTC do servidor; o limite diário (3 por tipo, PERGUNTA e TTS separados)
 * decide-se no servidor com as regras de limite-assistente.ts: no limite recusa (429) sem registar. Só se acrescenta;
 * reenvio com o mesmo request_id recusado. Só vê tudo quem tem `ver_todos`; os outros só os seus usos.
 */
export const queroUsoAssistente = definirRecurso({
  nome: 'quero_uso_assistente',
  rotulo: 'Uso do assistente',
  singular: 'Uso do assistente',
  icone: 'carrinho',
  campoTitulo: 'tipo',
  ordemPadrao: '-criado_em',
  descricao: 'Pedidos ao assistente por utilizador, dia e tipo (limite diário de 3 por tipo).',
  campos: [
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', somenteLeitura: true, max: 80, lista: true, filtro: true },
    { nome: 'dia', rotulo: 'Dia (UTC)', tipo: 'texto', somenteLeitura: true, max: 10, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('PERGUNTA', 'Pergunta', 'azul'), op('TTS', 'Voz', 'cinza')], padrao: 'PERGUNTA', lista: true, filtro: true },
    { nome: 'restam', rotulo: 'Restam hoje', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
    { nome: 'request_id', rotulo: 'Identificador do envio', tipo: 'texto', obrigatorio: true, max: 64, oculto: true },
  ],
  unicos: [['request_id']],
  escopo: (r, { usuario, pode: p }) => p('ver_todos', 'quero_uso_assistente') || r.user_id === usuario.id,
  regras: {
    antesDeGravar({ atual, final, valores, usuario, servicos, falhar }) {
      if (atual) return falhar(409, 'Um uso registado não se altera.');
      try {
        const tipo = validarTipoUso(String(final.tipo ?? 'PERGUNTA'));
        const agora = new Date().toISOString();
        const dia = agora.slice(0, 10);
        const feitos = servicos.store.todos('quero_uso_assistente')
          .filter((u) => u.user_id === usuario.id && u.dia === dia && u.tipo === tipo && !u.arquivado).length;
        const registos: RegistoUso[] = [{ user_id: usuario.id, dia, count: feitos, tipo }];
        const r = consumirLimite(registos, usuario.id, agora, tipo);
        if (r.limite) return falhar(429, 'Limite diário do assistente atingido.');
        for (const [k, v] of Object.entries({ user_id: usuario.id, dia, tipo, restam: r.restam })) { valores[k] = v; final[k] = v; }
      } catch (e) {
        if (e instanceof ErroLimiteAssistente) return falhar(e.status, e.message);
        throw e;
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um uso registado não se arquiva.'); },
  },
});
