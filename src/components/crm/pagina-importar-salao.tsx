'use client';

import { useState, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { useSessao } from '@/components/app/sessao';
import { crm } from '@/lib/api';
import { corpoImportacaoSalao, mensagemImportacao, type CampoSalao, type CamposSalao, type ResultadoImportacao } from '@/modulos/crm/importar-salao-ecra';

type ErroDeApi = Error & { erros?: Record<string, string> };

const CAMPOS: { id: CampoSalao; rotulo: string; longo?: boolean }[] = [
  { id: 'nome', rotulo: 'Nome do salão' },
  { id: 'telefone', rotulo: 'Telefone' },
  { id: 'whatsapp', rotulo: 'WhatsApp' },
  { id: 'bairro', rotulo: 'Bairro' },
  { id: 'endereco', rotulo: 'Endereço' },
  { id: 'instagram', rotulo: 'Instagram' },
  { id: 'observacoes', rotulo: 'Observações', longo: true },
];

/**
 * Importar salão (réplica de importarSalaoOlive): um salão de cada vez, sem duplicar. O duplicado (mesmo telefone, ou mesmo nome e bairro)
 * só é completado nos campos vazios; as travas e permissões são do servidor.
 */
export function PaginaImportarSalao() {
  const { empresaAtiva } = useSessao() as { empresaAtiva: string };
  const [campos, setCampos] = useState<CamposSalao>({});
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState('');

  async function importar() {
    const r = corpoImportacaoSalao(campos, empresaAtiva);
    if ('erro' in r) { setErro(r.erro); return; }
    setErro('');
    setAEnviar(true);
    try {
      const res = (await crm.importarSalao(r.corpo)) as ResultadoImportacao;
      toast.success(mensagemImportacao(res));
      setCampos({});
    } catch (e) {
      const er = e as ErroDeApi;
      setErro(Object.values(er.erros ?? {})[0] ?? er.message ?? 'Não foi possível importar.');
    } finally { setAEnviar(false); }
  }

  return (
    <div>
      <CabecalhoPagina titulo="Importar salão" descricao="Indique o nome ou o telefone. Se o salão já existir, só se completam os campos vazios." voltarPara={null} acoes={null}>{null}</CabecalhoPagina>
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void importar(); }}>
        {CAMPOS.map((c) => (
          <div key={c.id}>
            <label htmlFor={`salao-${c.id}`} className="text-muted-foreground mb-1 block text-xs">{c.rotulo}</label>
            {c.longo
              ? <Textarea id={`salao-${c.id}`} className="" rows={3} maxLength={2000} value={campos[c.id] ?? ''} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setCampos({ ...campos, [c.id]: e.target.value })} />
              : <Input id={`salao-${c.id}`} className="" type="text" value={campos[c.id] ?? ''} onChange={(e: ChangeEvent<HTMLInputElement>) => setCampos({ ...campos, [c.id]: e.target.value })} />}
          </div>
        ))}
        {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
        <Button type="submit" variant="default" className="" size="default" disabled={aEnviar}>{aEnviar ? 'A importar…' : 'Importar salão'}</Button>
      </form>
    </div>
  );
}
