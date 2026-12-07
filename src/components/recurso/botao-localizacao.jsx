'use client';

import { LocateFixed } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/** Preenche coordenadas com o GPS do aparelho: aoObter({ latitude, longitude }). */
export function BotaoLocalizacao({ aoObter }) {
  const obter = () => {
    if (!('geolocation' in navigator)) return toast.error('Este navegador não dá acesso ao GPS.');
    if (!window.isSecureContext) return toast.error('O GPS só funciona abrindo http://localhost no próprio telemóvel.');
    const aviso = toast.loading('A obter a localização…');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        aoObter({ latitude: p.coords.latitude.toFixed(7).replace('.', ','), longitude: p.coords.longitude.toFixed(7).replace('.', ',') });
        toast.success(`Localização obtida (precisão ~${Math.round(p.coords.accuracy)} m).`, { id: aviso });
      },
      (e) => toast.error(e.code === 1 ? 'Permissão de localização negada.' : 'Não foi possível obter a localização.', { id: aviso }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  return <Button type="button" variant="outline" size="sm" onClick={obter}><LocateFixed /> Usar a minha localização</Button>;
}
