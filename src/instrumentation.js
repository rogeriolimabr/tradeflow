// Corre uma vez quando o servidor do Next.js arranca: abre os dados e mostra o primeiro acesso.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { contexto } = await import('./nucleo/servidor/contexto.ts');
  const { config, inicio } = contexto();
  console.log(`\n  TradeFlow ${config.versao} — dados em ${config.dadosDir}`);
  const p = inicio.primeiroAcesso;
  if (p) {
    console.log('  ┌──────────────── PRIMEIRO ACESSO ────────────────');
    console.log(`  │ E-mail: ${p.email}`);
    console.log(`  │ Senha temporária: ${p.senha}`);
    console.log('  │ (o sistema pede para trocar no primeiro login)');
    console.log(`  │ Cópia em: ${p.arquivo}`);
    console.log('  └─────────────────────────────────────────────────\n');
  }
}
