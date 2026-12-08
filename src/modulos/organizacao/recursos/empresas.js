import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { criarFuncoesIniciais } from '../../acesso/regras.ts';

/** Empresa cliente do TradeFlow. É o "inquilino": todos os outros registros pertencem a uma. */
export const empresas = definirRecurso({
  nome: 'empresas',
  rotulo: 'Empresas',
  singular: 'Empresa',
  icone: 'predio',
  porEmpresa: false,
  inquilino: true,
  campoTitulo: 'nome',
  descricao: 'Clientes atendidos pelo TradeFlow. Cada empresa só vê os próprios dados.',
  campos: [
    { nome: 'nome', rotulo: 'Razão social / nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'nome_curto', rotulo: 'Nome curto', tipo: 'texto', max: 40, lista: true, busca: true, ajuda: 'Como aparece nos menus e relatórios.' },
    { nome: 'nif', rotulo: 'NIF', tipo: 'texto', max: 20, busca: true },
    { nome: 'categoria', rotulo: 'Segmento', tipo: 'texto', max: 60, lista: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVA', 'Ativa', 'verde'), op('PROSPECTO', 'Prospecto', 'azul'), op('SUSPENSA', 'Suspensa', 'amarelo')], padrao: 'ATIVA', lista: true, filtro: true, apenasAdmin: true },
    { nome: 'plano', rotulo: 'Plano', tipo: 'enum', opcoes: [op('STARTER', 'Starter'), op('PRO', 'Pro', 'azul'), op('ENTERPRISE', 'Enterprise', 'roxo'), op('INTERNO', 'Interno', 'amarelo')], padrao: 'STARTER', lista: true, filtro: true, apenasAdmin: true },
    { nome: 'modo_gestao', rotulo: 'Modo de gestão', tipo: 'enum', opcoes: [op('GESTAO_WFCR', 'Gerido pela WFCR', 'amarelo'), op('GESTAO_CLIENTE', 'Gerido pelo cliente', 'azul')], padrao: 'GESTAO_WFCR', apenasAdmin: true },
    { nome: 'responsavel', rotulo: 'Responsável', tipo: 'texto', max: 80, secao: 'Contacto' },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'telefone', secao: 'Contacto' },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email', secao: 'Contacto' },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 40, padrao: 'Luanda', secao: 'Contacto' },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 60, secao: 'Contacto' },
    { nome: 'endereco', rotulo: 'Endereço', tipo: 'textoLongo', secao: 'Contacto' },
    { nome: 'cor_primaria', rotulo: 'Cor da marca', tipo: 'cor', secao: 'Operação' },
    { nome: 'horas_esperadas_dia', rotulo: 'Horas esperadas por dia', tipo: 'numero', min: 1, max: 24, padrao: 8, secao: 'Operação' },
    { nome: 'tolerancia_checkin_min', rotulo: 'Tolerância de check-in (min)', tipo: 'inteiro', min: 0, max: 240, padrao: 15, secao: 'Operação' },
    { nome: 'vendas_catalogo_obrigatorio', rotulo: 'Vendas só com produtos do catálogo', tipo: 'booleano', secao: 'Operação', apenasAdmin: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'textoLongo' },
  ],
  unicos: [['nome'], ['nif']],
  regras: {
    // Empresa nova: as funções começam como cópia da sugestão dos módulos (depois editam-se por empresa).
    depois({ acao, registro, usuario, servicos }) {
      if (acao !== 'criar') return;
      criarFuncoesIniciais(servicos, usuario, registro.id);
    },
  },
  pendencias: [
    { chave: 'sem_nif', rotulo: 'Sem NIF', teste: (r) => vazio(r.nif) },
    { chave: 'sem_contacto', rotulo: 'Sem telefone nem e-mail', teste: (r) => vazio(r.telefone) && vazio(r.email) },
  ],
});
