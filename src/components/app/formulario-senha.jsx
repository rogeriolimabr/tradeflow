'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { contas } from '@/lib/api';

/** Troca de senha (senha atual + nova + confirmação). Chama aoConcluir() ao terminar. */
export function FormularioSenha({ aoConcluir, rotuloBotao = 'Trocar senha' }) {
  const [valores, setValores] = useState({ atual: '', nova: '', confirmar: '' });
  const [erros, setErros] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const mudar = (k) => (e) => setValores((v) => ({ ...v, [k]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    if (valores.nova !== valores.confirmar) return setErros({ confirmar: 'As senhas não coincidem.' });
    setOcupado(true);
    setErros({});
    try {
      await contas.trocarSenha(valores.atual, valores.nova);
      toast.success('Senha alterada.');
      setValores({ atual: '', nova: '', confirmar: '' });
      aoConcluir?.();
    } catch (falha) {
      setErros(falha.erros ?? {});
      toast.error(falha.message);
    } finally {
      setOcupado(false);
    }
  };

  const campo = (k, rotulo, autoComplete) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`senha-${k}`}>{rotulo}</Label>
      <Input id={`senha-${k}`} type="password" autoComplete={autoComplete} value={valores[k]} onChange={mudar(k)} aria-invalid={erros[k] ? true : undefined} required />
      {erros[k] && <p role="alert" className="text-destructive text-xs">{erros[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      {campo('atual', 'Senha atual', 'current-password')}
      {campo('nova', 'Nova senha (mín. 8, letras e números)', 'new-password')}
      {campo('confirmar', 'Confirmar nova senha', 'new-password')}
      <Button type="submit" disabled={ocupado}>{ocupado && <Loader2 className="animate-spin" />}{rotuloBotao}</Button>
    </form>
  );
}
