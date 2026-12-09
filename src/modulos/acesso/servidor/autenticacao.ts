// Liga o pedido HTTP a um usuário. Site: cookie de sessão. App nativa: token Bearer (a mesma sessão). Decisão D7.
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import { ligarMatrizDaEmpresa } from '../regras.ts';
import type { Autenticacao } from '../../../nucleo/servidor/contexto.ts';
import { CODIGO_VER_COMO_SO_LEITURA, comoFuncao, pedidoPermitidoEmVerComo } from '../../../nucleo/ver-como.ts';
import type { VerComo } from './ver-como.ts';

export const COOKIE = 'tf_sessao';
const ROTAS_TROCA_SENHA = ['/api/auth/eu', '/api/auth/senha'];

export function cookieSessao(token: string, maxAge: number, seguro: boolean): string {
  const partes = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${maxAge}`];
  if (seguro) partes.push('Secure');
  return partes.join('; ');
}

function lerCookie(request: Request, nome: string): string | null {
  for (const parte of (request.headers.get('cookie') ?? '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) {
      try { return decodeURIComponent(parte.slice(i + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

function lerBearer(request: Request): string | null {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get('authorization') ?? '');
  return m?.[1] ?? null;
}

/** A app nativa pede o token no corpo da resposta do login (o site recebe só o cookie HttpOnly). */
export const pedidoDaApp = (request: Request): boolean => request.headers.get('x-tradeflow-cliente') === 'app';

/** Um registo de `usuarios` só vale como Usuario se tiver papel; caso contrário a sessão é recusada. */
export function comoUsuario(r: Registro | null): Usuario | null {
  if (!r) return null;
  const valorPapel = r.papel;
  return typeof valorPapel === 'string' && valorPapel ? { ...r, papel: valorPapel } : null;
}

type Sessoes = { validar: (token: string | null) => { id: string; usuario_id: string } | null };

export function criarAutenticacao({ store, sessoes, verComo }: { store: StoreSqlite; sessoes: Sessoes; verComo?: VerComo }): Autenticacao {
  return {
    /** Lança 401/403 quando a rota exige sessão. */
    resolver(request, { publica, caminho }) {
      const token = lerCookie(request, COOKIE) ?? lerBearer(request);
      const sessao = sessoes.validar(token);
      let usuario = sessao ? comoUsuario(store.obter('usuarios', sessao.usuario_id)) : null;
      if (usuario && (usuario.arquivado || !usuario.ativo)) usuario = null;
      if (usuario) {
        // «Ver como função» (TVERCOMO): o pedido corre com a função vista, só em leitura; `usuarioReal()` devolve quem é de facto.
        const modo = verComo && sessao ? verComo.estado(sessao.id, usuario) : null;
        if (modo) {
          if (!pedidoPermitidoEmVerComo(request.method, caminho)) {
            throw new ErroHttp(403, `A ver como «${modo.funcao}»: só leitura. Saia do modo para alterar.`, { codigo: CODIGO_VER_COMO_SO_LEITURA });
          }
          usuario = comoFuncao(usuario, modo);
        }
        ligarMatrizDaEmpresa(store, usuario);
      }
      if (!publica && !usuario) throw new ErroHttp(401, 'Sessão expirada. Entre novamente.');
      if (!publica && usuario?.deve_trocar_senha && !ROTAS_TROCA_SENHA.includes(caminho)) {
        throw new ErroHttp(403, 'Troque a senha temporária para continuar.', { codigo: 'TROCAR_SENHA' });
      }
      return { usuario, token };
    },
  };
}
