// Origens da app nativa (Capacitor) autorizadas a chamar a API (decisão D7).
// Android: https://localhost · iOS: capacitor://localhost. Outras só por TF_ORIGENS_APP (separadas por vírgula).
const PADRAO = ['https://localhost', 'capacitor://localhost'] as const;

type Ambiente = Readonly<Record<string, string | undefined>>;

export function origensDaApp(env: Ambiente = process.env): Set<string> {
  const extra = String(env.TF_ORIGENS_APP ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return new Set<string>([...PADRAO, ...extra]);
}

export const origemDaApp = (origem: string | null | undefined, env?: Ambiente): boolean => Boolean(origem) && origensDaApp(env).has(String(origem));
