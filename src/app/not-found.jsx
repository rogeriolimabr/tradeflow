import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NaoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <p className="text-5xl font-bold">404</p>
        <p className="text-muted-foreground">Página não encontrada.</p>
        <Button asChild><Link href="/">Voltar ao painel</Link></Button>
      </div>
    </main>
  );
}
