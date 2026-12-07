'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { SeletorSimples } from '@/components/comum/seletor-simples';
import { SeletorReferencia } from '@/components/recurso/seletor-referencia';
import { ControloImagem } from '@/components/recurso/controlo-imagem';

const MODO_TECLADO = { inteiro: 'numeric', numero: 'decimal', moeda: 'decimal', coordenada: 'decimal', ean: 'numeric', telefone: 'tel', email: 'email' };

/** Controlo de formulário para qualquer tipo de campo do schema. Valor sempre controlado. */
export function CampoFormulario({ recurso, campo: c, valor, aoMudar, erro, empresaId, refAtual, opcoesPermitidas }) {
  const id = `campo-${c.nome}`;
  const comum = { id, 'aria-invalid': erro ? true : undefined, 'aria-describedby': erro ? `${id}-erro` : undefined };

  let controlo;
  if (c.tipo === 'booleano') {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 pt-6">
          <Checkbox {...comum} checked={!!valor} onCheckedChange={(v) => aoMudar(v === true)} />
          <Label htmlFor={id}>{c.rotulo}</Label>
        </div>
        {c.ajuda && <p className="text-muted-foreground text-xs">{c.ajuda}</p>}
      </div>
    );
  }
  if (c.tipo === 'enum') {
    controlo = <SeletorSimples id={id} valor={valor} aoMudar={aoMudar} invalido={!!erro} rotuloVazio={c.obrigatorio ? undefined : '— não definido —'} opcoes={c.opcoes.filter((o) => !opcoesPermitidas || opcoesPermitidas.includes(o.valor) || o.valor === valor).map((o) => ({ valor: o.valor, rotulo: o.rotulo }))} />;
  } else if (c.tipo === 'ref') {
    controlo = <SeletorReferencia id={id} recurso={recurso} campo={c} valor={valor} aoMudar={aoMudar} empresaId={empresaId} refAtual={refAtual} invalido={!!erro} />;
  } else if (c.tipo === 'textoLongo') {
    controlo = <Textarea {...comum} value={valor ?? ''} maxLength={2000} rows={3} onChange={(e) => aoMudar(e.target.value)} />;
  } else if (c.tipo === 'cor') {
    controlo = <Input {...comum} type="color" className="h-9 w-20 p-1" value={valor || c.padrao || '#FCE94F'} onChange={(e) => aoMudar(e.target.value)} />;
  } else if (c.tipo === 'imagem') {
    controlo = <ControloImagem id={id} valor={valor} aoMudar={aoMudar} empresaId={empresaId} invalido={!!erro} />;
  } else if (c.tipo === 'data') {
    controlo = <Input {...comum} type="date" value={valor ?? ''} onChange={(e) => aoMudar(e.target.value)} />;
  } else {
    controlo = (
      <Input
        {...comum}
        type={c.tipo === 'email' ? 'email' : c.tipo === 'telefone' ? 'tel' : 'text'}
        inputMode={MODO_TECLADO[c.tipo]}
        className={c.tipo === 'ean' ? 'font-mono' : undefined}
        maxLength={c.tipo === 'ean' ? 14 : c.max ?? 200}
        autoComplete="off"
        value={valor ?? ''}
        onChange={(e) => aoMudar(e.target.value)}
      />
    );
  }

  return (
    <div className={`flex flex-col gap-1.5 ${c.tipo === 'textoLongo' ? 'sm:col-span-2' : ''}`}>
      <Label htmlFor={id}>{c.rotulo}{c.obrigatorio && <span className="text-destructive" aria-hidden="true">*</span>}</Label>
      {controlo}
      {c.ajuda && !erro && <p className="text-muted-foreground text-xs">{c.ajuda}</p>}
      {erro && <p id={`${id}-erro`} role="alert" className="text-destructive text-xs">{erro}</p>}
    </div>
  );
}
