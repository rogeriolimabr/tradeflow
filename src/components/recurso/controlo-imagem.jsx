'use client';

import { useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MiniaturaImagem } from '@/components/comum/miniatura-imagem';
import { arquivos } from '@/lib/api';
import { comprimirImagem } from '@/lib/dispositivo';

/** Campo "imagem" num formulário: tira/escolhe a foto, reduz, envia e guarda o endereço devolvido. */
export function ControloImagem({ id, valor, aoMudar, empresaId, invalido }) {
  const entrada = useRef(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);

  async function escolhido(e) {
    const ficheiro = e.target.files?.[0];
    if (!ficheiro) return;
    setOcupado(true);
    setErro(null);
    try {
      const { valor: novo } = await arquivos.enviar(await comprimirImagem(ficheiro), empresaId);
      aoMudar(novo);
    } catch (x) {
      setErro(x.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {valor && <MiniaturaImagem valor={valor} />}
      <input ref={entrada} id={id} type="file" accept="image/*" capture="environment" className="hidden" onChange={escolhido} />
      <Button type="button" variant="outline" size="sm" aria-invalid={invalido || undefined} disabled={ocupado} onClick={() => entrada.current.click()}>
        {ocupado ? <Loader2 className="animate-spin" /> : <Camera />} {valor ? 'Trocar foto' : 'Tirar / escolher foto'}
      </Button>
      {valor && <Button type="button" variant="ghost" size="icon" aria-label="Remover foto" onClick={() => aoMudar('')}><X /></Button>}
      {erro && <p role="alert" className="text-destructive text-xs">{erro}</p>}
    </div>
  );
}
