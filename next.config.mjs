// Dois alvos com o mesmo código (decisões D5/D6):
//   · site (Vercel):            npm run build
//   · app nativa (Capacitor):   TF_ALVO=app npm run build:app  → ficheiros estáticos em out/
// Na app só entram as páginas (.jsx); a API (.js), o proxy e os endereços antigos (.web.jsx) ficam só no site.
const app = process.env.TF_ALVO === 'app';

// CSP: só recursos do próprio TradeFlow. 'unsafe-inline' nos scripts é exigido pelo Next em páginas estáticas
// (decisão D6 impede nonces por pedido); continua a bloquear scripts de qualquer outro domínio.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const cabecalhosSeguranca = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // (duas extensões na app: com uma só o Next 16.5 falha no carregador — 'app.jsx' não tem ficheiros)
  // Páginas: .tsx (ou .jsx ainda por migrar). API: route.ts/route.js. Só no site: *.web.tsx/jsx, proxy.ts/js.
  pageExtensions: app ? ['app.tsx', 'tsx', 'jsx'] : ['web.tsx', 'web.jsx', 'tsx', 'jsx', 'ts', 'js'],
  // Migração gradual para TypeScript: um import "./x.js" encontra x.ts quando o ficheiro já foi migrado.
  webpack(config) {
    config.resolve.extensionAlias = { '.js': ['.ts', '.tsx', '.js', '.jsx'], '.jsx': ['.tsx', '.jsx'] };
    return config;
  },
  // O esquema da base é lido em tempo de execução (réplica Turso na Vercel): tem de ir junto com as funções.
  outputFileTracingIncludes: { '/**': ['./db/esquema/**/*'] },
  env: { NEXT_PUBLIC_TF_ALVO: app ? 'app' : 'site' },
  ...(app
    ? { output: 'export', trailingSlash: true, images: { unoptimized: true } }
    : { async headers() { return [{ source: '/:caminho*', headers: cabecalhosSeguranca }]; } }),
};

export default nextConfig;
