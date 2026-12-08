import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import { MODULOS_PORTAL } from '../portal-cliente.ts';

/** Módulos do portal guardados como texto separado por vírgulas; vazio = todos (como no Base44). */
// tipo-unknown: valor vindo do formulário, ainda não validado
const modulosDe = (v: unknown): string[] => String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

/**
 * Conta contratante (réplica de ContaContratante do Base44): a conta do cliente no portal. Nome obrigatório; os módulos visíveis
 * só podem ser os conhecidos do portal; a liberação para operações reais (liberacao_*) é só do servidor e só a administração a dá,
 * pela ação `liberar`, com quem/quando/âmbito carimbados. Conta nova nasce sem liberação. Não se arquiva (inativa-se).
 */
export const contasContratantes = definirRecurso({
  nome: 'contas_contratantes',
  rotulo: 'Contas contratantes',
  singular: 'Conta contratante',
  icone: 'empresa',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Contas dos clientes que entram no portal. Módulos visíveis, plano e a liberação para operações reais (só a administração).',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'nif', rotulo: 'NIF', tipo: 'texto', max: 30 },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 120 },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'texto', max: 30 },
    { nome: 'endereco', rotulo: 'Endereço', tipo: 'texto', max: 200 },
    { nome: 'plano', rotulo: 'Plano', tipo: 'enum', opcoes: [op('BASICO', 'Básico', 'verde'), op('PRO', 'Pro', 'azul'), op('ENTERPRISE', 'Enterprise', 'roxo')], padrao: 'BASICO', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza')], padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'modulos_visiveis', rotulo: 'Módulos visíveis (separados por vírgula; vazio = todos)', tipo: 'texto', max: 300 },
    { nome: 'ocultar_valores', rotulo: 'Ocultar preços e totais no portal', tipo: 'booleano', padrao: false },
    { nome: 'is_teste', rotulo: 'Conta de teste', tipo: 'booleano', padrao: false, lista: true, filtro: true },
    { nome: 'liberacao_operacional', rotulo: 'Operação real liberada', tipo: 'booleano', padrao: false, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'liberacao_em', rotulo: 'Liberada em', tipo: 'dataHora', somenteLeitura: true },
    { nome: 'liberacao_por', rotulo: 'Liberada por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'liberacao_ambito', rotulo: 'Âmbito da liberação', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'observacoes', rotulo: 'Observações internas', tipo: 'textoLongo', max: 1000 },
  ],
  distribuicoes: [{ titulo: 'Contas por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros }) {
      // A liberação é só do servidor: o cliente não a envia nem a muda; conta nova nasce sem ela.
      for (const [k, v] of [['liberacao_operacional', false], ['liberacao_em', null], ['liberacao_por', null], ['liberacao_ambito', null]] as const) {
        const alvo = atual ? (atual[k] ?? v) : v;
        valores[k] = alvo; final[k] = alvo;
      }
      if (final.modulos_visiveis !== undefined && !vazio(final.modulos_visiveis)) {
        const invalidos = modulosDe(final.modulos_visiveis).filter((m) => !(MODULOS_PORTAL as readonly string[]).includes(m));
        if (invalidos.length) erros.modulos_visiveis = `Módulo desconhecido no portal: ${invalidos.join(', ')}.`;
      }
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma conta contratante não se arquiva: inativa-se.'); },
  },
  acoes: [
    { chave: 'liberar', rotulo: 'Liberar operação real', icone: 'acao', permissao: 'editar', confirmar: { titulo: 'Liberar operação real?', texto: 'A conta passa a aceitar operações sobre dados reais. Só a administração o faz.', rotulo: 'Liberar' },
      visivel: (r) => !r.arquivado && r.liberacao_operacional !== true && r.is_teste !== true && r.status === 'ATIVO',
      executar: ({ registro, usuario, servicos }) => {
        if (!ehAdmin(usuario)) throw Object.assign(new Error('Só a administração liberta operações reais.'), { status: 403 });
        if (registro.is_teste === true) throw Object.assign(new Error('Conta de teste não precisa de liberação.'), { status: 422 });
        if (registro.status !== 'ATIVO') throw Object.assign(new Error('Só uma conta ativa pode ser liberada.'), { status: 422 });
        if (registro.liberacao_operacional === true) throw Object.assign(new Error('A conta já está liberada.'), { status: 409 });
        return servicos.registros.atualizar(usuario, 'contas_contratantes', String(registro.id), {}, { porServico: true, definir: { liberacao_operacional: true, liberacao_em: new Date().toISOString(), liberacao_por: usuario.id, liberacao_ambito: 'OPERACAO_REAL' } });
      } },
  ],
});
