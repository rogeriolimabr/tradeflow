'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CampoFormulario } from '@/components/recurso/campo-formulario';
import { BotaoLocalizacao } from '@/components/recurso/botao-localizacao';

/** Um bloco (seção do schema) de campos de formulário. */
export function SecaoFormulario({ titulo, recurso, campos, valores, erros, aoMudar, empresaId, refs, extra, opcoesPermitidas = {} }) {
  const coordenadas = campos.filter((c) => c.tipo === 'coordenada');
  return (
    <Card className="gap-4">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{titulo}</CardTitle>
        {coordenadas.length === 2 && (
          <BotaoLocalizacao aoObter={({ latitude, longitude }) => { aoMudar(coordenadas[0].nome, latitude); aoMudar(coordenadas[1].nome, longitude); }} />
        )}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {extra}
        {campos.map((c) => (
          <CampoFormulario
            key={c.nome}
            recurso={recurso}
            campo={c}
            valor={valores[c.nome]}
            erro={erros[c.nome]}
            aoMudar={(v) => aoMudar(c.nome, v)}
            empresaId={empresaId}
            refAtual={refs?.[c.nome]}
            opcoesPermitidas={opcoesPermitidas[c.nome]}
          />
        ))}
      </CardContent>
    </Card>
  );
}
