import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD } from '../../nucleo/opcoes.ts';
import { usuarios } from './recursos/usuarios.js';
import { funcoesAcesso } from './recursos/funcoes-acesso.ts';
import { PAPEIS } from './papeis.js';

/**
 * Acesso: usuários, papéis e as capacidades do núcleo por papel
 * ('auditoria' = ver histórico, 'importar' = importar planilhas, 'arquivos' = enviar fotos/imagens).
 */
export const acesso = definirModulo({
  nome: 'acesso',
  rotulo: 'Controle de Acesso',
  icone: 'chave',
  descricao: 'Utilizadores, funções e permissões da empresa.',
  cor: 'vermelho',
  recursos: [usuarios, funcoesAcesso],
  papeis: PAPEIS,
  colecoesInternas: ['sessoes', 'limite_login'],
  permissoes: {
    gestor: { usuarios: ACOES_CRUD, funcoes_acesso: ACOES_CRUD, gerir_funcoes: ['editar'], auditoria: ['ler'], importar: ['criar'], arquivos: ['criar'] },
  },
});
