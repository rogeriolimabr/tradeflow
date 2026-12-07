'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { contas } from '@/lib/api';

/** Ecrã de login. Depois de entrar volta para a página pedida (só caminhos internos). */
export function FormularioEntrar() {
  const params = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const voltar = (() => {
    const v = params.get('voltar') ?? '/';
    return v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/entrar') ? v : '/';
  })();

  const enviar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    setErro('');
    try {
      await contas.entrar(email, senha);
      router.replace(voltar); // navegação interna: funciona no site e nos ficheiros estáticos da app
    } catch (falha) {
      setErro(falha.message);
      setOcupado(false);
    }
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <span className="bg-primary text-primary-foreground mx-auto mb-2 grid size-12 place-items-center rounded-xl text-lg font-bold">TF</span>
        <CardTitle className="text-xl">TradeFlow</CardTitle>
        <CardDescription>Cadastros &amp; Admin</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="senha">Senha</Label>
            <Input id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </div>
          {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
          <Button type="submit" disabled={ocupado}>{ocupado ? <Loader2 className="animate-spin" /> : <LogIn />} Entrar</Button>
          <p className="text-muted-foreground text-center text-xs">Esqueceu a senha? Peça ao gestor para a redefinir.</p>
        </form>
      </CardContent>
    </Card>
  );
}
