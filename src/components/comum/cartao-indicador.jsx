import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

/** Cartão de número-chave (KPI), opcionalmente com barra de progresso e link. */
export function CartaoIndicador({ titulo, valor, detalhe, icone: Icone, progresso, href }) {
  const cartao = (
    <Card className="hover:border-primary/60 h-full gap-3 py-5 transition-colors">
      <CardHeader className="flex flex-row items-center justify-between px-5">
        <CardTitle className="text-muted-foreground text-sm font-medium">{titulo}</CardTitle>
        {Icone && <Icone className="text-muted-foreground size-4" aria-hidden="true" />}
      </CardHeader>
      <CardContent className="flex flex-col gap-2 px-5">
        <div className="text-3xl font-semibold tabular-nums">{valor}</div>
        {progresso !== undefined && <Progress value={progresso} aria-label={`${progresso}%`} />}
        {detalhe && <p className="text-muted-foreground text-xs">{detalhe}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href} className="block rounded-xl focus-visible:outline-2">{cartao}</Link> : cartao;
}
