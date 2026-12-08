// T53m — a matriz de permissões por função liga à gestão de acessos (gerir_acessos: só ADMIN) nas ações de cadastros_equipa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, erroDe as erroBruto } from './ajuda.js';

type ErroApi = { status: number };
// tipo-unknown: qualquer função de teste pode ser executada
const erroDe = (fn: () => unknown) => erroBruto(fn) as ErroApi;

test('trava (T53m): admin com cadastro ATIVO de outra função não gere acessos; sem cadastro ou inativo vale só o perfil', () => {
  const t = ambiente();
  try {
    const adm = { id: 'u-adm1', nome: 'Admin 1', papel: 'admin', ativo: true, empresa_id: t.emp1.id };
    const agora = new Date().toISOString();
    const base = { empresa_id: adm.empresa_id, matricula: 'M', criado_por: adm.id, criado_em: agora, atualizado_em: agora, arquivado: 0, versao: 1 };
    const alvo = t.registros.criar(adm, 'cadastros_equipa', { empresa_id: t.emp1.id, nome: 'Nova Pessoa', email: 'nova@x.ao', funcao: 'VENDEDOR' });
    // sem cadastro próprio: vale só o perfil de administrador
    t.registros.executarAcao(adm, 'cadastros_equipa', alvo.id, 'convidar');
    // cadastro ATIVO com função GESTOR: a matriz recusa gerir acessos
    const cad = t.store.inserir('cadastros_equipa', { ...base, nome: 'Admin', email: 'a@x.ao', funcao: 'GESTOR', user_id: adm.id, estado_convite: 'ACEITE', estado_acesso: 'ATIVO' });
    assert.equal(erroDe(() => t.registros.executarAcao(adm, 'cadastros_equipa', alvo.id, 'cancelar_convite')).status, 403);
    // função ADMIN: permitido
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'ADMIN' });
    t.registros.executarAcao(adm, 'cadastros_equipa', alvo.id, 'cancelar_convite');
    // acesso inativo: vale só o perfil
    t.store.substituir('cadastros_equipa', { ...cad, funcao: 'GESTOR', estado_acesso: 'INATIVO' });
    t.registros.executarAcao(adm, 'cadastros_equipa', alvo.id, 'convidar');
  } finally { t.fechar(); }
});
