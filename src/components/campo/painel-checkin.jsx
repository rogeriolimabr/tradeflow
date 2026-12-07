'use client';

import { useState } from 'react';
import { LocateFixed, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { formatarNumero } from '@/nucleo/texto';

/**
 * Check-in numa loja: lê o GPS, mostra a distância (avaliar(loja, lat, lng)) e pede motivo se estiver fora do raio.
 * A decisão final é do servidor; isto só avisa antes.
 */
export function PainelCheckin({ loja, obterPosicao, avaliar, aoConfirmar, aoCancelar }) {
  const [posicao, setPosicao] = useState(null);
  const [erro, setErro] = useState(null);
  const [lendo, setLendo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const avaliacao = posicao ? avaliar(loja, posicao.latitude, posicao.longitude) : null;
  const fora = avaliacao?.dentro_raio === false;

  async function ler() {
    setLendo(true);
    setErro(null);
    try { setPosicao(await obterPosicao()); } catch (e) { setErro(e.message); } finally { setLendo(false); }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4">
      <p className="font-semibold">Check-in em {loja.nome}</p>
      <Button variant="outline" onClick={ler} disabled={lendo}>{lendo ? <Loader2 className="animate-spin" /> : <LocateFixed />} {posicao ? 'Ler o GPS de novo' : 'Ler o meu GPS'}</Button>
      {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
      {posicao && (
        <p className="text-sm">
          {avaliacao.dentro_raio === null && 'A loja ainda não tem GPS confirmado: o check-in fica registado com a sua posição.'}
          {avaliacao.dentro_raio === true && `Dentro da loja (${formatarNumero(avaliacao.distancia_loja_m)} m).`}
          {fora && <span className="text-destructive">Está a {formatarNumero(avaliacao.distancia_loja_m)} m da loja (raio {loja.geofence_metros ?? 200} m).</span>}
          <span className="text-muted-foreground block text-xs">Precisão do GPS: {formatarNumero(posicao.precisao)} m</span>
        </p>
      )}
      {fora && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="motivo-fora">Motivo do check-in fora da loja *</Label>
          <Textarea id="motivo-fora" rows={2} value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" disabled={!posicao || (fora && motivo.trim().length < 5)} onClick={() => aoConfirmar({ loja, posicao, motivo: motivo.trim() })}>Confirmar check-in</Button>
        <Button variant="ghost" onClick={aoCancelar}>Cancelar</Button>
      </div>
    </div>
  );
}
