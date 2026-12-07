import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CartaoIndicador } from '@/components/comum/cartao-indicador';
import { formatarNumero } from '@/nucleo/texto';

const MAX_ERROS = 200;

/** Resultado de uma importação (simulada ou real). */
export function RelatorioImportacao({ relatorio: r }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">{r.simulacao ? <Badge variant="amarelo">Simulação — nada foi gravado</Badge> : <Badge variant="verde">Gravado</Badge>}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CartaoIndicador titulo="Linhas" valor={formatarNumero(r.total)} />
        <CartaoIndicador titulo="Novos" valor={formatarNumero(r.criados)} />
        <CartaoIndicador titulo="Atualizados" valor={formatarNumero(r.atualizados)} detalhe={r.sem_alteracao ? `${r.sem_alteracao} sem alteração` : undefined} />
        <CartaoIndicador titulo="Com erro" valor={formatarNumero(r.erros.length)} />
      </div>
      <Card className="gap-3">
        <CardHeader><CardTitle>Colunas</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap gap-1.5">{r.colunas.reconhecidas.map((c) => <Badge key={c.coluna} variant="verde">{c.coluna} → {c.campo}</Badge>)}</div>
          {r.colunas.ignoradas.length > 0 && (
            <div><span className="text-muted-foreground">Ignoradas: </span>{r.colunas.ignoradas.map((c) => <Badge key={c} variant="cinza" className="mr-1">{c}</Badge>)}</div>
          )}
          {r.referencias_novas?.length > 0 && <p><span className="text-muted-foreground">Serão criados: </span>{r.referencias_novas.join(', ')}</p>}
        </CardContent>
      </Card>
      {r.erros.length > 0 && (
        <Card className="gap-3">
          <CardHeader><CardTitle>Linhas com erro (não serão gravadas)</CardTitle></CardHeader>
          <CardContent>
            <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto text-sm">
              {r.erros.slice(0, MAX_ERROS).map((e) => (
                <li key={e.linha} className="border-b border-dashed pb-2"><strong>Linha {e.linha}:</strong> {e.mensagens.join(' · ')}</li>
              ))}
            </ul>
            {r.erros.length > MAX_ERROS && <p className="text-muted-foreground mt-2 text-xs">+ {r.erros.length - MAX_ERROS} linhas com erro.</p>}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
