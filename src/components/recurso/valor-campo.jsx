import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { SeloOpcao } from '@/components/recurso/selo-opcao';
import { MiniaturaImagem } from '@/components/comum/miniatura-imagem';
import { formatarKz, formatarNumero, formatarData, formatarDataHora, vazio, eanValido } from '@/nucleo/texto';
import { rotaFicha } from '@/lib/rotas';

/** Mostra o valor de qualquer campo do schema de forma legível. */
export function ValorCampo({ campo: c, registro, links = true }) {
  const v = registro[c.nome];
  if (c.tipo === 'booleano') return <Badge variant={v ? 'verde' : 'cinza'}>{v ? 'Sim' : 'Não'}</Badge>;
  if (vazio(v)) return <span className="text-muted-foreground">—</span>;
  switch (c.tipo) {
    case 'enum':
      return <SeloOpcao campo={c} valor={v} />;
    case 'ref': {
      const ref = registro._ref?.[c.nome];
      if (!ref) return <span className="text-muted-foreground">—</span>;
      if (!links || ref.arquivado) return <span className={ref.arquivado ? 'line-through opacity-70' : ''}>{ref.titulo}</span>;
      return <Link className="underline-offset-4 hover:underline" href={rotaFicha(c.ref, ref.id)}>{ref.titulo}</Link>;
    }
    case 'moeda': return <span className="tabular-nums">{formatarKz(v)}</span>;
    case 'numero': return <span className="tabular-nums">{formatarNumero(v, v % 1 ? 2 : 0)}</span>;
    case 'inteiro': return <span className="tabular-nums">{formatarNumero(v)}</span>;
    case 'coordenada': return <span className="font-mono text-xs">{v}</span>;
    case 'data': return formatarData(v);
    case 'dataHora': return formatarDataHora(v);
    case 'cor':
      return <span className="inline-flex items-center gap-2"><span className="size-4 rounded-full border" style={{ background: v }} />{v}</span>;
    case 'telefone':
      return links ? <a className="hover:underline" href={`tel:${String(v).replace(/\s/g, '')}`}>{v}</a> : v;
    case 'email':
      return links ? <a className="hover:underline" href={`mailto:${v}`}>{v}</a> : v;
    case 'ean':
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs">
          {v}
          {!eanValido(v) && <AlertTriangle className="size-3.5 text-yellow-500" aria-label="Dígito verificador não confere" />}
        </span>
      );
    case 'imagem': return <MiniaturaImagem valor={v} />;
    case 'textoLongo': return <span className="whitespace-pre-line">{v}</span>;
    default: return String(v);
  }
}
