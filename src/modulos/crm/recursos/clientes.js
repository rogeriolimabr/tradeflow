import { definirRecurso } from '../../../nucleo/definir.ts';
import { vazio, chaveBusca } from '../../../nucleo/texto.ts';
import { FUNCOES_CAMPO, FUNCOES_CHEFIA } from '../../organizacao/opcoes.js';
import { TIPO_CLIENTE, STATUS_CLIENTE, ORIGEM } from '../opcoes.js';
import { temIdentificador, procurarCliente } from '../regras.js';
import { exigirFuncaoEquipa } from '../../organizacao/regras.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';

/** Cliente único do ecossistema: o CRM, o QUERO e o KubuKa apontam todos para aqui. */
export const crmClientes = definirRecurso({
  nome: 'crm_clientes',
  rotulo: 'Clientes',
  singular: 'Cliente',
  icone: 'pessoa',
  campoTitulo: 'nome',
  descricao: 'Um cliente = uma ficha. Telefone, NIF e código nunca se repetem na mesma empresa.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', max: 30, lista: true, busca: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPO_CLIENTE, lista: true, filtro: true },
    { nome: 'status', rotulo: 'Situação', tipo: 'enum', opcoes: STATUS_CLIENTE, padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'telefone', lista: true, busca: true },
    { nome: 'whatsapp', rotulo: 'WhatsApp', tipo: 'telefone' },
    { nome: 'nif', rotulo: 'NIF', tipo: 'texto', max: 20, busca: true },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email' },
    { nome: 'instagram', rotulo: 'Instagram', tipo: 'texto', max: 60 },
    { nome: 'vendedor_id', rotulo: 'Vendedor', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: ['VENDEDOR', ...FUNCOES_CAMPO, 'SUPERVISOR'] }, filtro: true },
    { nome: 'supervisor_id', rotulo: 'Supervisor da carteira', tipo: 'ref', ref: 'colaboradores', refFiltro: { funcao: FUNCOES_CHEFIA }, filtro: true },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante (portal)', tipo: 'ref', ref: 'contas_contratantes', filtro: true, ajuda: 'Conta do portal a que este cliente pertence; o portal só mostra dados dos clientes da própria conta.' },
    { nome: 'loja_id', rotulo: 'É a loja (PDV)', tipo: 'ref', ref: 'lojas', ajuda: 'Se o cliente é um PDV do TradeFlow, ligue-o à loja em vez de duplicar.' },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 40, secao: 'Morada' },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 60, lista: true, filtro: false, busca: true, secao: 'Morada' },
    { nome: 'bairro', rotulo: 'Bairro', tipo: 'texto', max: 60, busca: true, secao: 'Morada' },
    { nome: 'endereco', rotulo: 'Endereço', tipo: 'textoLongo', secao: 'Morada' },
    { nome: 'endereco_referencia', rotulo: 'Ponto de referência', tipo: 'texto', max: 200, secao: 'Morada' },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90, secao: 'Morada' },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180, secao: 'Morada' },
    { nome: 'origem', rotulo: 'Registado por', tipo: 'enum', opcoes: ORIGEM, padrao: 'CRM', somenteLeitura: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  unicos: [['codigo'], ['email']],
  validar(r) {
    const e = {};
    if (!temIdentificador(r)) e.telefone = 'Indique o telefone, o NIF, o e-mail ou o código (sem isso não dá para evitar duplicados).';
    if (vazio(r.latitude) !== vazio(r.longitude)) e.longitude = 'Preencha latitude e longitude juntas.';
    return e;
  },
  pendencias: [
    { chave: 'sem_telefone', rotulo: 'Sem telefone', teste: (r) => vazio(r.telefone) },
    { chave: 'sem_vendedor', rotulo: 'Sem vendedor', teste: (r) => vazio(r.vendedor_id) },
    { chave: 'sem_gps', rotulo: 'Sem GPS', teste: (r) => vazio(r.latitude) },
  ],
  duplicados: [{ motivo: 'Mesmo nome', chave: (r) => chaveBusca(r.nome) }],
  distribuicoes: [{ titulo: 'Clientes por situação', campo: 'status' }, { titulo: 'Clientes por tipo', campo: 'tipo' }],
  importacao: {
    chaves: ['codigo', 'nome'],
    sinonimos: { nome: ['cliente', 'nome do cliente'], telefone: ['telemovel', 'contacto'], nif: ['contribuinte'], vendedor_id: ['vendedor'] },
  },
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos, entrada, definir }) {
      // T53l: quem tem cadastro de equipa ATIVO fica limitado à matriz da sua função (criar_cliente/editar_cliente).
      exigirFuncaoEquipa(servicos.store, usuario, atual ? 'editar_cliente' : 'criar_cliente');
      if (!atual && !definir?.origem) { valores.origem = 'CRM'; final.origem = 'CRM'; }
      // #212: trocar OU limpar o vendedor/supervisor de uma carteira já atribuída é só da administração (limpar e reatribuir não contorna).
      if (atual && !vazio(atual.vendedor_id) && (vazio(final.vendedor_id) || final.vendedor_id !== atual.vendedor_id) && !ehAdmin(usuario)) {
        throw Object.assign(new Error('Só a administração troca ou limpa o vendedor da carteira.'), { status: 403 });
      }
      if (atual && !vazio(atual.supervisor_id) && (vazio(final.supervisor_id) || final.supervisor_id !== atual.supervisor_id) && !ehAdmin(usuario)) {
        throw Object.assign(new Error('Só a administração troca ou limpa o supervisor da carteira.'), { status: 403 });
      }
      // T53p (réplica de atribuirCarteira): mudar o vendedor de um cliente já existente só pela administração,
      // e o responsável tem de existir, ser da empresa e ter acesso ativo.
      if (!vazio(final.vendedor_id) && final.vendedor_id !== (atual?.vendedor_id ?? null)) {
        const resp = servicos.store.obter('colaboradores', String(final.vendedor_id));
        const empresaCli = atual?.empresa_id ?? entrada?.empresa_id;
        if (!resp || (empresaCli && resp.empresa_id !== empresaCli)) erros.vendedor_id = 'Responsável inexistente ou de outra empresa.';
        else if (resp.status !== 'ATIVO') erros.vendedor_id = 'Responsável com acesso não ativo.';
        else if (atual && !vazio(atual.vendedor_id) && !ehAdmin(usuario)) throw Object.assign(new Error('Só a administração atribui a carteira a outro responsável.'), { status: 403 });
      }
      // T53r: o supervisor da carteira é chefia ativa da mesma empresa; trocá-lo só pela administração.
      if (!vazio(final.supervisor_id) && final.supervisor_id !== (atual?.supervisor_id ?? null)) {
        const sup = servicos.store.obter('colaboradores', String(final.supervisor_id));
        const empresaCli = atual?.empresa_id ?? entrada?.empresa_id;
        if (!sup || (empresaCli && sup.empresa_id !== empresaCli)) erros.supervisor_id = 'Supervisor inexistente ou de outra empresa.';
        else if (sup.status !== 'ATIVO' || !FUNCOES_CHEFIA.includes(sup.funcao)) erros.supervisor_id = 'O supervisor tem de ser chefia com acesso ativo.';
        else if (atual && !vazio(atual.supervisor_id) && !ehAdmin(usuario)) throw Object.assign(new Error('Só a administração troca o supervisor da carteira.'), { status: 403 });
      }
      // T58e: a conta contratante existe e é da mesma empresa; trocá-la só pela administração (escopo do portal).
      if (atual && !vazio(atual.conta_contratante_id) && (final.conta_contratante_id ?? null) !== atual.conta_contratante_id && !ehAdmin(usuario)) {
        throw Object.assign(new Error('Só a administração troca ou limpa a conta contratante do cliente.'), { status: 403 });
      }
      if (!vazio(final.conta_contratante_id) && final.conta_contratante_id !== (atual?.conta_contratante_id ?? null)) {
        const conta = servicos.store.obter('contas_contratantes', String(final.conta_contratante_id));
        const empresaCli = atual?.empresa_id ?? entrada?.empresa_id;
        if (!conta || conta.arquivado || (empresaCli && conta.empresa_id !== empresaCli)) erros.conta_contratante_id = 'Conta inexistente ou de outra empresa.';
        else if (atual && !vazio(atual.conta_contratante_id) && !ehAdmin(usuario)) throw Object.assign(new Error('Só a administração troca a conta contratante do cliente.'), { status: 403 });
      }
      if (!['telefone', 'nif'].some((k) => !vazio(final[k])) || erros.telefone || erros.nif) return;
      const empresa = atual?.empresa_id ?? entrada?.empresa_id;
      const daEmpresa = servicos.registros.filtrar(usuario, 'crm_clientes', { arquivados: 'todos', empresa_id: empresa })
        .filter((c) => !empresa || c.empresa_id === empresa);
      for (const campo of ['telefone', 'nif']) {
        const { cliente } = procurarCliente(daEmpresa, { [campo]: final[campo] }, atual?.id);
        if (cliente) erros[campo] = `Já existe o cliente "${cliente.nome}" com este ${campo === 'nif' ? 'NIF' : 'telefone'}${cliente.arquivado ? ' (arquivado)' : ''}.`;
      }
    },
  },
});
