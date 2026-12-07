// Gera os ecrãs da app nativa (ficheiros estáticos em out/). Decisões D5/D6.
// Uso: TF_API=https://<projeto>.vercel.app npm run build:app
import { spawnSync } from 'node:child_process';

const api = process.env.TF_API ?? process.env.NEXT_PUBLIC_TF_API ?? '';
// https obrigatório; http só para testar no próprio computador (localhost).
if (!/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$)/.test(api)) {
  console.error('✗ Indique o endereço da API na Vercel: TF_API=https://<projeto>.vercel.app npm run build:app');
  process.exit(1);
}
const r = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build', '--webpack'], {
  stdio: 'inherit',
  env: { ...process.env, TF_ALVO: 'app', NEXT_PUBLIC_TF_API: api },
});
process.exit(r.status ?? 1);
