'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Alterna entre tema escuro (padrão) e claro, guardando a escolha. */
export function AlternarTema() {
  const [escuro, setEscuro] = useState(true);
  useEffect(() => setEscuro(document.documentElement.classList.contains('dark')), []);
  const alternar = () => {
    const novo = !escuro;
    document.documentElement.classList.toggle('dark', novo);
    try { localStorage.setItem('tf_tema', novo ? 'escuro' : 'claro'); } catch { /* ignora */ }
    setEscuro(novo);
  };
  return (
    <Button variant="ghost" size="icon" onClick={alternar} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'}>
      {escuro ? <Sun /> : <Moon />}
    </Button>
  );
}
