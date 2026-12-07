// Contas: login, troca e redefinição de senha. Só servidor.
import { conferirSenha, gerarHash, validarForcaSenha, senhaTemporaria } from './senha.js';
import { segredoSenha } from '../papeis.js';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';

export function criarContas({ store, sessoes, limitador, auditoria }) {
  let hashFalso; // usado quando o e-mail não existe, para o tempo de resposta não revelar contas

  function entrar({ email, senha, ip, agente }) {
    const emailN = String(email ?? '').trim().toLowerCase();
    const chave = `${emailN}|${ip}`;
    if (limitador.bloqueado(chave)) throw new ErroHttp(429, 'Muitas tentativas. Aguarde 15 minutos.');
    hashFalso ??= gerarHash('senha-inexistente-0');
    const u = store.todos('usuarios').find((x) => x.email === emailN && !x.arquivado);
    const confere = conferirSenha(String(senha ?? ''), u?.senha_hash ?? hashFalso) && !!u;
    if (!confere || !u.ativo) {
      limitador.falhou(chave);
      throw new ErroHttp(401, confere ? 'Este acesso está desativado. Fale com o gestor.' : 'E-mail ou senha incorretos.');
    }
    limitador.sucesso(chave);
    const sessao = sessoes.criar(u, { ip, agente });
    const atualizado = { ...u, ultimo_acesso: new Date().toISOString() };
    store.substituir('usuarios', atualizado);
    return { usuario: atualizado, ...sessao };
  }

  function trocarSenha(usuario, { atual, nova }, tokenAtual) {
    const u = store.obter('usuarios', usuario.id);
    if (!conferirSenha(String(atual ?? ''), u.senha_hash)) throw new ErroHttp(422, 'A senha atual não confere.', { erros: { atual: 'Senha atual incorreta.' } });
    const fraca = validarForcaSenha(nova);
    if (fraca) throw new ErroHttp(422, fraca, { erros: { nova: fraca } });
    if (String(nova) === String(atual)) throw new ErroHttp(422, 'Use uma senha diferente da atual.', { erros: { nova: 'Use uma senha diferente da atual.' } });
    store.substituir('usuarios', { ...u, senha_hash: gerarHash(String(nova)), deve_trocar_senha: false, versao: (u.versao ?? 1) + 1 });
    sessoes.encerrarDoUsuario(u.id, tokenAtual);
    auditoria.registrar({ usuario, acao: 'trocar_senha', recurso: 'usuarios', registro: u });
    return { ok: true };
  }

  function novaSenha() {
    const texto = senhaTemporaria();
    return { texto, hash: gerarHash(texto) };
  }

  function redefinirSenha(usuario, alvo) {
    const { texto, hash } = novaSenha();
    const novo = { ...alvo, senha_hash: hash, deve_trocar_senha: true, versao: alvo.versao + 1, atualizado_em: new Date().toISOString(), atualizado_por: usuario.id };
    store.substituir('usuarios', novo);
    auditoria.registrar({ usuario, acao: 'redefinir_senha', recurso: 'usuarios', registro: novo });
    sessoes.encerrarDoUsuario(alvo.id);
    return { _segredo: segredoSenha(alvo.email, texto) };
  }

  return { entrar, trocarSenha, novaSenha, redefinirSenha, encerrarSessoes: (id) => sessoes.encerrarDoUsuario(id) };
}
