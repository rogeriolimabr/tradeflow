import { Inbox } from 'lucide-react';

/** Mensagem para listas/blocos sem conteúdo. */
export function EstadoVazio({ icone: Icone = Inbox, titulo, texto, acao, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-12 text-center ${className}`}>
      <Icone className="text-muted-foreground size-8" aria-hidden="true" />
      <p className="font-medium">{titulo}</p>
      {texto && <p className="text-muted-foreground max-w-sm text-sm">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
