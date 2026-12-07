// Contas: login, troca e redefinição de senha. Só servidor.
import { z } from 'zod';
import { conferirSenha, gerarHash, validarForcaSenha, senhaTemporaria } from './senha.ts';
import { segredoSenha } from '../papeis.js';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { validar } from '../../../nucleo/servidor/validar.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import type { Auditoria } from '../../../nucleo/servidor/auditoria.ts';
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import type { Limitador, Sessoes } from './sessoes.ts';

/** Texto de entrada; qualquer outro tipo vira texto vazio e o login falha como "senha incorreta". */
const Texto = z.string().catch('');

const EntradaEntrar = z.object({
  email: Texto.transform((s) => s.trim().toLowerCase()),
  senha: Texto,
  ip: Texto,
  agente: z.string().nullish().transform((s) => s ?? null),
});

const EntradaTrocarSenha = z.object({
  atual: z.string({ error: 'Indique a senha atual.' }).max(200, 'Senha longa demais.'),
  nova: z.string({ error: 'Indique a nova senha.' }).max(200, 'Senha longa demais.'),
});

export interface EntradaLogin {
  email: string;
  senha: string;
  ip: string;
  agente: string | null;
}
export interface ResultadoLogin {
  usuario: Registro;
  token: string;
  maxAgeSeg: number;
}

export interface DependenciasContas {
  store: StoreSqlite;
  sessoes: Sessoes;
  limitador: Limitador;
  auditoria: Auditoria;
}

export interface Contas {
  /** `entrada` chega do pedido HTTP: é validada aqui. */
  entrar: (entrada: EntradaLogin) => ResultadoLogin;
  trocarSenha: (usuario: Usuario, entrada: { atual: string; nova: string }, tokenAtual: string | null) => { ok: true };
  novaSenha: () => { texto: string; hash: string };
  redefinirSenha: (usuario: Usuario, alvo: Registro) => { _segredo: ReturnType<typeof segredoSenha> };
  encerrarSessoes: (id: string) => void;
}

export function criarContas({ store, sessoes, limitador, auditoria }: DependenciasContas): Contas {
  let hashFalso: string | undefined; // usado quando o e-mail não existe, para o tempo de resposta não revelar contas

  function entrar(entrada: EntradaLogin): ResultadoLogin {
    const { email, senha, ip, agente } = EntradaEntrar.parse(entrada);
    const chave = `${email}|${ip}`;
    if (limitador.bloqueado(chave)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
    hashFalso ??= gerarHash('senha-inexistente-0');
    const u = store.todos('usuarios').find((x) => x['email'] === email && !x.arquivado);
    const confere = conferirSenha(senha, u?.['senha_hash'] ?? hashFalso) && !!u;
    if (!u || !confere || !u['ativo']) {
      limitador.falhou(chave);
      throw new ErroHttp(401, confere ? 'Este acesso está desativado. Fale com o gestor.' : 'E-mail ou senha incorretos.');
    }
    limitador.sucesso(chave);
    const sessao = sessoes.criar(u, { ip, agente });
    const atualizado = { ...u, ultimo_acesso: new Date().toISOString() };
    store.substituir('usuarios', atualizado);
    return { usuario: atualizado, ...sessao };
  }

  function trocarSenha(usuario: Usuario, entrada: { atual: string; nova: string }, tokenAtual: string | null): { ok: true } {
    const { atual, nova } = validar(EntradaTrocarSenha, entrada);
    const u = store.obter('usuarios', usuario.id);
    if (!u) throw new ErroHttp(401, 'Sessão expirada. Entre novamente.');
    if (!conferirSenha(atual, u['senha_hash'])) throw new ErroHttp(422, 'A senha atual não confere.', { erros: { atual: 'Senha atual incorreta.' } });
    const fraca = validarForcaSenha(nova);
    if (fraca) throw new ErroHttp(422, fraca, { erros: { nova: fraca } });
    if (nova === atual) throw new ErroHttp(422, 'Use uma senha diferente da atual.', { erros: { nova: 'Use uma senha diferente da atual.' } });
    store.substituir('usuarios', { ...u, senha_hash: gerarHash(nova), deve_trocar_senha: false, versao: (u.versao ?? 1) + 1 });
    sessoes.encerrarDoUsuario(u.id, tokenAtual);
    auditoria.registrar({ usuario, acao: 'trocar_senha', recurso: 'usuarios', registro: u });
    return { ok: true };
  }

  function novaSenha(): { texto: string; hash: string } {
    const texto = senhaTemporaria();
    return { texto, hash: gerarHash(texto) };
  }

  function redefinirSenha(usuario: Usuario, alvo: Registro): { _segredo: ReturnType<typeof segredoSenha> } {
    const { texto, hash } = novaSenha();
    const novo = { ...alvo, senha_hash: hash, deve_trocar_senha: true, versao: (alvo.versao ?? 0) + 1, atualizado_em: new Date().toISOString(), atualizado_por: usuario.id };
    store.substituir('usuarios', novo);
    auditoria.registrar({ usuario, acao: 'redefinir_senha', recurso: 'usuarios', registro: novo });
    sessoes.encerrarDoUsuario(alvo.id);
    return { _segredo: segredoSenha(String(alvo['email'] ?? ''), texto) };
  }

  return { entrar, trocarSenha, novaSenha, redefinirSenha, encerrarSessoes: (id) => sessoes.encerrarDoUsuario(id) };
}
