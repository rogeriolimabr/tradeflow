'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, FileUp, Loader2, PlayCircle, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { RelatorioImportacao } from '@/components/recurso/relatorio-importacao';
import { SeletorEmpresa } from '@/components/app/seletor-empresa';
import { useSessao } from '@/components/app/sessao';
import { recursos } from '@/lib/api';
import { RECURSOS, IMPORTAVEIS } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';

const LIMITE_BYTES = 7_000_000;

/** Importação por planilha CSV para qualquer cadastro importável: simula e depois grava. */
export function ImportadorRecurso({ recurso }) {
  const def = RECURSOS[recurso];
  const { usuario, admin, empresaAtiva } = useSessao();
  const [empresa, setEmpresa] = useState(empresaAtiva);
  const [arquivo, setArquivo] = useState(null);
  const [csv, setCsv] = useState('');
  const [relatorio, setRelatorio] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  if (!IMPORTAVEIS.includes(recurso) || !pode(usuario, 'criar', 'importar')) {
    return <EstadoVazio titulo="Importação indisponível" texto="Este cadastro não aceita importação ou o seu perfil não tem permissão." />;
  }

  const escolher = async (e) => {
    const f = e.target.files?.[0];
    setRelatorio(null);
    if (!f) return;
    if (f.size > LIMITE_BYTES) { toast.error('Arquivo grande demais (máx. 7 MB). Divida em partes.'); return; }
    setArquivo(f);
    setCsv(await f.text());
  };

  const enviar = async (simular) => {
    if (admin && !empresa) { toast.error('Escolha a empresa de destino.'); return; }
    setOcupado(true);
    try {
      const r = await recursos.importar(recurso, { csv, empresa_id: empresa || undefined, simular });
      setRelatorio(r);
      if (!simular) toast.success(`Importação concluída: ${r.criados} novo(s), ${r.atualizados} atualizado(s).`);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const podeGravar = relatorio?.simulacao && relatorio.criados + relatorio.atualizados > 0;

  return (
    <>
      <CabecalhoPagina titulo={`Importar ${def.rotulo.toLowerCase()}`} descricao="Carregue uma planilha CSV (Excel: Guardar como → CSV). Primeiro simulamos; só grava quando confirmar." voltarPara={`/r/${recurso}`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gap-4 lg:col-span-1">
          <CardHeader>
            <CardTitle>1. Arquivo</CardTitle>
            <CardDescription>Linhas já existentes são atualizadas (células vazias não apagam nada). As novas são criadas.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {admin && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="empresa-destino">Empresa de destino</Label>
                <SeletorEmpresa id="empresa-destino" valor={empresa} aoMudar={(v) => { setEmpresa(v); setRelatorio(null); }} />
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="arquivo-csv">Planilha CSV</Label>
              <Input id="arquivo-csv" type="file" accept=".csv,text/csv,.txt" onChange={escolher} />
              {arquivo && <p className="text-muted-foreground text-xs">{arquivo.name}</p>}
            </div>
            <Button asChild variant="link" className="justify-start px-0">
              <a href={recursos.urlExportar(recurso, { empresa_id: empresa || undefined })}><Download /> Baixar modelo (dados atuais)</a>
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={!csv || ocupado} onClick={() => enviar(true)}>{ocupado ? <Loader2 className="animate-spin" /> : <PlayCircle />} Simular</Button>
              <Button disabled={!podeGravar || ocupado} onClick={() => enviar(false)}><Upload /> Importar de verdade</Button>
            </div>
          </CardContent>
        </Card>
        <div className="lg:col-span-2">
          {relatorio ? <RelatorioImportacao relatorio={relatorio} /> : (
            <EstadoVazio icone={FileUp} titulo="Ainda sem simulação" texto="Escolha o arquivo e carregue em Simular para ver o que vai acontecer antes de gravar." />
          )}
          {relatorio && !relatorio.simulacao && (
            <Button asChild variant="outline" className="mt-4"><Link href={`/r/${recurso}`}>Ver {def.rotulo.toLowerCase()}</Link></Button>
          )}
        </div>
      </div>
    </>
  );
}
