import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { cortar } from '../guias-avisos.ts';

const MODULOS = [op('ponto_diario', 'Ponto diário', 'azul'), op('presenca', 'Presença', 'azul'), op('midia', 'Média', 'azul'), op('gps', 'GPS', 'azul'), op('validacao_hora', 'Validação de hora', 'azul'), op('validacao_posse', 'Validação de posse', 'azul'), op('acesso', 'Acesso', 'azul'), op('outros', 'Outros', 'cinza')];
const OPERACOES = [op('leitura', 'Leitura', 'cinza'), op('criacao', 'Criação', 'cinza'), op('atualizacao', 'Atualização', 'cinza'), op('upload', 'Envio de ficheiro', 'cinza'), op('validacao', 'Validação', 'cinza'), op('gps', 'GPS', 'cinza'), op('outros', 'Outros', 'cinza')];
const TIPOS = [op('USUARIO', 'Do utilizador', 'amarelo'), op('SISTEMA', 'Do sistema', 'vermelho')];
const ORIGENS = [op('ONLINE', 'Online', 'verde'), op('OFFLINE', 'Offline', 'amarelo')];
const LIMITES: Record<string, number> = { rota: 120, acao: 60, funcao: 60, empresa_nome: 160, acao_id: 80, ponto_id: 80, entidade_alvo: 80, codigo_erro: 80, mensagem: 1000, corpo_pedido: 2000, resposta_servidor: 1000, campo_rejeitado: 80, request_id: 120 };

/**
 * Registo de erros do campo (réplica de SystemErrorLogCampo/erroCampo): qualquer perfil regista (a mensagem é obrigatória), o
 * servidor fixa quem, o e-mail e a hora, e corta os textos ao máximo em vez de recusar (o registo de erros nunca deve falhar por
 * tamanho). Só a gestão lê e só ela marca como resolvido; o resto é imutável e não se arquiva.
 */
export const errosSistemaCampo = definirRecurso({
  nome: 'erros_sistema_campo',
  rotulo: 'Erros do campo',
  singular: 'Erro do campo',
  icone: 'lista',
  campoTitulo: 'mensagem',
  ordemPadrao: '-data_hora',
  descricao: 'Erros que a equipa de campo encontrou, para a gestão tratar.',
  campos: [
    { nome: 'data_hora', rotulo: 'Data e hora', tipo: 'dataHora', somenteLeitura: true, lista: true },
    { nome: 'rota', rotulo: 'Rota', tipo: 'texto', lista: true, filtro: true },
    { nome: 'modulo', rotulo: 'Módulo', tipo: 'enum', opcoes: MODULOS, padrao: 'outros', lista: true, filtro: true },
    { nome: 'acao', rotulo: 'Ação', tipo: 'texto' },
    { nome: 'user_id', rotulo: 'Utilizador', tipo: 'texto', max: 80, somenteLeitura: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 200, somenteLeitura: true, lista: true, busca: true },
    { nome: 'funcao', rotulo: 'Função', tipo: 'texto' },
    { nome: 'empresa_nome', rotulo: 'Empresa', tipo: 'texto' },
    { nome: 'acao_id', rotulo: 'Ação do campo', tipo: 'texto' },
    { nome: 'ponto_id', rotulo: 'Ponto', tipo: 'texto' },
    { nome: 'entidade_alvo', rotulo: 'Entidade', tipo: 'texto' },
    { nome: 'operacao', rotulo: 'Operação', tipo: 'enum', opcoes: OPERACOES, padrao: 'outros' },
    { nome: 'codigo_http', rotulo: 'Código HTTP', tipo: 'inteiro', min: 0, padrao: 0, lista: true },
    { nome: 'codigo_erro', rotulo: 'Código do erro', tipo: 'texto' },
    { nome: 'mensagem', rotulo: 'Mensagem', tipo: 'texto', obrigatorio: true, lista: true },
    { nome: 'corpo_pedido', rotulo: 'Pedido enviado', tipo: 'texto' },
    { nome: 'resposta_servidor', rotulo: 'Resposta do servidor', tipo: 'texto' },
    { nome: 'campo_rejeitado', rotulo: 'Campo rejeitado', tipo: 'texto' },
    { nome: 'request_id', rotulo: 'Pedido (id)', tipo: 'texto' },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: ORIGENS, padrao: 'ONLINE' },
    { nome: 'duracao_ms', rotulo: 'Duração (ms)', tipo: 'inteiro', min: 0, padrao: 0 },
    { nome: 'tipo_erro', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, padrao: 'SISTEMA', lista: true, filtro: true },
    { nome: 'resolvido', rotulo: 'Resolvido', tipo: 'booleano', padrao: false, lista: true, filtro: true },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, usuario, falhar }) {
      const fixar = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        for (const c of Object.keys(final)) {
          if (c === 'resolvido' || c === 'atualizado_em' || c === 'atualizado_por' || c === 'versao') continue;
          if (String(final[c] ?? '') !== String(atual[c] ?? '')) { falhar(422, 'Um erro registado só se marca como resolvido.'); return; }
        }
        return;
      }
      for (const [k, max] of Object.entries(LIMITES)) if (k in final) fixar(k, cortar(final[k], max));
      if (!final.mensagem) { erros.mensagem = 'Indique a mensagem do erro.'; return; }
      fixar('user_id', usuario.id ?? null); fixar('email', String(usuario.email ?? '')); fixar('data_hora', new Date().toISOString());
      fixar('resolvido', false);
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um erro registado não se arquiva.'); },
  },
});
