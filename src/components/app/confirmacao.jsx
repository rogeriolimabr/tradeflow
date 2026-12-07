'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const Contexto = createContext(null);

/** Permite `await confirmar({ titulo, texto, perigo })` em qualquer componente. */
export function ProvedorConfirmacao({ children }) {
  const [pedido, setPedido] = useState(null);
  const resolver = useRef(null);

  const confirmar = useCallback((opcoes) => new Promise((resolve) => {
    resolver.current = resolve;
    setPedido(opcoes);
  }), []);

  const responder = (valor) => {
    resolver.current?.(valor);
    resolver.current = null;
    setPedido(null);
  };

  return (
    <Contexto.Provider value={confirmar}>
      {children}
      <AlertDialog open={!!pedido} onOpenChange={(aberto) => { if (!aberto) responder(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pedido?.titulo}</AlertDialogTitle>
            <AlertDialogDescription>{pedido?.texto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => responder(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant={pedido?.perigo ? 'destructive' : 'default'} onClick={() => responder(true)}>
              {pedido?.rotulo ?? 'Confirmar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Contexto.Provider>
  );
}

export function useConfirmar() {
  return useContext(Contexto);
}
