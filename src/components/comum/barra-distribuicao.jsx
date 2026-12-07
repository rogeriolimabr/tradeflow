import { formatarNumero } from '@/nucleo/texto';

const CORES = {
  verde: 'bg-emerald-500', azul: 'bg-sky-500', amarelo: 'bg-primary', vermelho: 'bg-red-500', roxo: 'bg-violet-500', cinza: 'bg-muted-foreground/40',
};

/** Barras horizontais de proporção: [{ rotulo, total, cor }] */
export function BarraDistribuicao({ itens }) {
  const soma = itens.reduce((s, i) => s + i.total, 0) || 1;
  return (
    <ul className="flex flex-col gap-3">
      {itens.map((i) => {
        const pct = Math.round((i.total / soma) * 100);
        return (
          <li key={i.rotulo} className="text-sm">
            <div className="mb-1 flex justify-between gap-2">
              <span>{i.rotulo}</span>
              <span className="text-muted-foreground tabular-nums">{formatarNumero(i.total)} · {pct}%</span>
            </div>
            <div className="bg-muted h-2 overflow-hidden rounded-full">
              <div className={`${CORES[i.cor] ?? CORES.cinza} h-full rounded-full`} style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
