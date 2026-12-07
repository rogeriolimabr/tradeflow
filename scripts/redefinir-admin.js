// Gera uma nova senha temporária para o administrador (se esqueceu a senha).
// Uso: npm run redefinir-admin   (com o servidor parado)

import { lerConfig } from '../src/nucleo/servidor/config.ts';
import { criarArmazenamento } from '../src/nucleo/servidor/armazenamento.ts';
import { ehAdmin } from '../src/nucleo/papel.ts';
import { gerarHash, senhaTemporaria } from '../src/modulos/acesso/servidor/senha.ts';

const config = lerConfig();
const store = criarArmazenamento(config);
const admin = store.todos('usuarios').find((u) => u.email === config.adminEmail)
  ?? store.todos('usuarios').find((u) => ehAdmin(u) && !u.arquivado);

if (!admin) {
  console.log('Não há administrador. Basta iniciar o servidor (npm start) que ele é criado.');
  process.exit(0);
}
const senha = senhaTemporaria(12);
store.substituir('usuarios', { ...admin, ativo: true, arquivado: false, senha_hash: gerarHash(senha), deve_trocar_senha: true, versao: (admin.versao ?? 1) + 1 });
for (const s of store.todos('sessoes')) if (s.usuario_id === admin.id) store.remover('sessoes', s.id);
store.gravarTudo();
console.log(`\nE-mail: ${admin.email}\nNova senha temporária: ${senha}\n`);
