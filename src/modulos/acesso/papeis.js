// Papéis de acesso do TradeFlow (API pública do módulo Acesso).
import { op } from '../../nucleo/opcoes.ts';
import { ehAdmin, PAPEL_ADMIN } from '../../nucleo/papel.ts';

export const PAPEIS = [
  op(PAPEL_ADMIN, 'Administrador WFCR', 'vermelho'),
  op('gestor', 'Gestor da empresa', 'roxo'),
  op('supervisor', 'Supervisor', 'azul'),
  op('promotor', 'Promotor / Repositor', 'verde'),
  op('cliente', 'Cliente (só leitura)', 'cinza'),
];

/** Papéis que este usuário pode atribuir a outros. */
export function papeisAtribuiveis(usuario) {
  if (ehAdmin(usuario)) return PAPEIS.map((p) => p.valor);
  if (usuario?.papel === 'gestor') return PAPEIS.map((p) => p.valor).filter((p) => p !== PAPEL_ADMIN);
  return [];
}

/** Conteúdo mostrado uma única vez ao criar acesso ou redefinir senha. */
export function segredoSenha(email, senha) {
  return {
    titulo: 'Senha temporária',
    texto: 'Envie estes dados à pessoa. A senha só aparece agora e terá de ser trocada no primeiro acesso.',
    itens: [{ rotulo: 'E-mail', valor: email }],
    valor: senha,
  };
}
