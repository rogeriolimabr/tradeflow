// Parte de servidor do módulo Acesso: serviços de contas e a autenticação usada pelo núcleo.
import { criarSessoes, criarLimitador } from './sessoes.js';
import { criarContas } from './contas.js';
import { criarAutenticacao } from './autenticacao.ts';
import { garantirAdministrador } from './primeiro-acesso.js';
import type { Servicos } from '../../../nucleo/tipos.ts';
import type { ParteServidor } from '../../../nucleo/servidor/contexto.ts';

export type ServicosAcesso = ReturnType<typeof criarContas> & { sessoes: ReturnType<typeof criarSessoes> };

declare module '../../../nucleo/tipos.ts' {
  interface Servicos {
    acesso: ServicosAcesso;
  }
}

export function criarServidorAcesso({ store, auditoria, config }: Servicos): ParteServidor {
  const sessoes = criarSessoes(store);
  const contas = criarContas({ store, sessoes, limitador: criarLimitador(), auditoria });
  setInterval(() => sessoes.limparExpiradas(), 60 * 60 * 1000).unref?.();
  const servicos: ServicosAcesso = { ...contas, sessoes };
  return {
    nome: 'acesso',
    servicos,
    autenticacao: criarAutenticacao({ store, sessoes }),
    aoIniciar: () => ({ primeiroAcesso: garantirAdministrador(store, config) }),
  };
}
