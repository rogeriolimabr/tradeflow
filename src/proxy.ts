// CORS só para a app nativa e só na API (o site usa a mesma origem e não precisa). Decisão D7.
import { NextResponse, type NextRequest } from 'next/server';
import { origemDaApp } from '@/nucleo/servidor/origens';

const CABECALHOS: Readonly<Record<string, string>> = {
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-TradeFlow, X-TradeFlow-Cliente',
  'Access-Control-Max-Age': '600',
  Vary: 'Origin',
};

export function proxy(request: NextRequest): NextResponse {
  const origem = request.headers.get('origin');
  if (!origem || !origemDaApp(origem)) return NextResponse.next();
  const cors: Record<string, string> = { ...CABECALHOS, 'Access-Control-Allow-Origin': origem };
  if (request.method === 'OPTIONS') return new NextResponse(null, { status: 204, headers: cors });
  const resposta = NextResponse.next();
  for (const [k, v] of Object.entries(cors)) resposta.headers.set(k, v);
  return resposta;
}

export const config = { matcher: '/api/:caminho*' };
