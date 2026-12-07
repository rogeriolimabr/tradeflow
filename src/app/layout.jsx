import './globals.css';
import { Toaster } from '@/components/ui/sonner';

export const metadata = {
  title: { default: 'TradeFlow', template: '%s · TradeFlow' },
  description: 'TradeFlow — Cadastros & Admin',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#16171d',
};

// Aplica o tema guardado antes de pintar a página (evita "piscar").
const temaInicial = "try{if(localStorage.getItem('tf_tema')==='claro')document.documentElement.classList.remove('dark')}catch(e){}";

const API_DA_APP = process.env.NEXT_PUBLIC_TF_ALVO === 'app' ? String(process.env.NEXT_PUBLIC_TF_API ?? '') : '';
const cspDaApp = API_DA_APP
  ? `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self' ${API_DA_APP}; object-src 'none'; base-uri 'self'; form-action 'self'`
  : '';

export default function RootLayout({ children }) {
  return (
    <html lang="pt" className="dark" suppressHydrationWarning>
      <head>
        {/* App nativa: sem servidor para enviar cabeçalhos, o CSP vai no próprio HTML e só deixa falar com a API. */}
        {cspDaApp && <meta httpEquiv="Content-Security-Policy" content={cspDaApp} />}
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body>
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
