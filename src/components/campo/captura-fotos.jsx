'use client';

import { useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Um botão por tipo de foto pedido. Abre a câmara, reduz a imagem (comprimir) e entrega
 * { tipo, dataUrl }. `feitos` = tipos já tirados.
 */
export function CapturaFotos({ tipos, feitos = [], comprimir, aoTirar }) {
  const entrada = useRef(null);
  const [tipoAtual, setTipoAtual] = useState(null);
  const [erro, setErro] = useState(null);
  const [previas, setPrevias] = useState({});
  const feitosSet = new Set(feitos);

  function abrir(tipo) {
    setTipoAtual(tipo);
    setErro(null);
    entrada.current.value = '';
    entrada.current.click();
  }

  async function escolhido(e) {
    const ficheiro = e.target.files?.[0];
    if (!ficheiro || !tipoAtual) return;
    try {
      const dataUrl = await comprimir(ficheiro);
      setPrevias((p) => ({ ...p, [tipoAtual]: dataUrl }));
      await aoTirar({ tipo: tipoAtual, dataUrl });
    } catch (x) {
      setErro(x.message);
    } finally {
      setTipoAtual(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input ref={entrada} type="file" accept="image/*" capture="environment" className="hidden" onChange={escolhido} />
      <div className="grid grid-cols-2 gap-2">
        {tipos.map((t) => (
          <Button key={t.valor} variant={feitosSet.has(t.valor) ? 'secondary' : 'outline'} className="h-auto flex-col gap-1 py-3" onClick={() => abrir(t.valor)} disabled={!!tipoAtual}>
            {previas[t.valor]
              ? <img src={previas[t.valor]} alt="" className="h-14 w-full rounded object-cover" />
              : tipoAtual === t.valor ? <Loader2 className="animate-spin" /> : feitosSet.has(t.valor) ? <CheckCircle2 className="text-green-600" /> : <Camera />}
            <span className="text-xs">{t.rotulo}</span>
          </Button>
        ))}
      </div>
      {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
    </div>
  );
}
