import { ImageOff } from 'lucide-react';
import { urlImagem } from '@/lib/api';

/** Miniatura clicável de um valor de imagem; endereços que o navegador não abre aparecem como texto. */
export function MiniaturaImagem({ valor, tamanho = 'size-14' }) {
  const url = urlImagem(valor);
  if (!url) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1 text-xs" title={String(valor)}>
        <ImageOff className="size-3.5" aria-hidden="true" /> Ficheiro no sistema antigo
      </span>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block">
      <img src={url} alt="Foto" loading="lazy" referrerPolicy="no-referrer" className={`${tamanho} rounded-md border object-cover`} />
    </a>
  );
}
