'use client';

import { useState } from 'react';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SeletorSimples } from '@/components/comum/seletor-simples';
import { SeletorEmpresa } from '@/components/app/seletor-empresa';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { api, recursos } from '@/lib/api';
import { textoListaParcial } from '@/lib/lista-parcial';
import { matrizSugerida, rotuloPapel } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import type { Registro } from '@/nucleo/tipos';
import { ACAO_VER_COMO, CAPACIDADE_VER_COMO } from '@/nucleo/ver-como';
import { opcoesDeFuncao, podeComecarVerComo, textoFaixaVerComo, type FaixaVerComo } from '@/nucleo/ver-como-ecra';

type Pedir = (caminho: string, opcoes?: { metodo?: string; corpo?: { empresa_id: string; funcao: string } }) => Promise<void>;
const pedir = api as Pedir;
interface Sessao { usuario: (Parameters<typeof pode>[0] & { empresa_id?: string | null }) | null; admin: boolean; empresaAtiva: string; verComo: FaixaVerComo | null; recarregar: () => Promise<void> }
const useSessaoTipada = (): Sessao => useSessao() as Sessao;
// tipo-unknown: erro da API, só se lê a mensagem
interface ErroDeApi { message?: string }
interface FuncaoLida { chave: string; nome: string; ativo?: boolean }

/** Faixa fixa no topo de todas as telas enquanto o modo «Ver como função» está ativo. */
export function FaixaVerComo() {
  const { verComo, recarregar } = useSessaoTipada();
  const [saindo, setSaindo] = useState(false);
  if (!verComo) return null;
  async function sair() {
    setSaindo(true);
    try {
      await pedir('/acesso/ver-como', { metodo: 'DELETE' });
      await recarregar();
      window.location.assign('/');
    } catch (e) {
      toast.error((e as ErroDeApi).message ?? 'Não foi possível sair do modo.');
      setSaindo(false);
    }
  }
  return (
    <div role="status" className="bg-primary text-primary-foreground flex min-h-10 items-center justify-center gap-3 px-3 py-1.5 text-sm">
      <Eye className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate font-medium">{textoFaixaVerComo(verComo)}</span>
      <span aria-hidden="true">·</span>
      <Button variant="secondary" size="sm" className="min-h-8" disabled={saindo} onClick={sair}>Sair</Button>
    </div>
  );
}

/** Botão e diálogo para começar a ver o sistema como uma função de uma empresa (só com a permissão `ver_como`). */
export function BotaoVerComo({ className }: { className?: string }) {
  const { usuario, admin, empresaAtiva, verComo, recarregar } = useSessaoTipada();
  const [aberto, setAberto] = useState(false);
  const [empresaId, setEmpresaId] = useState<string>('');
  const [funcao, setFuncao] = useState<string>('');
  const [enviando, setEnviando] = useState(false);
  const empresa = admin ? empresaId : usuario?.empresa_id ?? '';
  const { dados } = useCarregar(
    () => (aberto && empresa ? recursos.listar('funcoes_acesso', { empresa_id: empresa, por_pagina: 200 }) : Promise.resolve({ itens: [] })),
    [aberto, empresa],
  ) as { dados: { itens: Registro[]; total?: number } | null };
  if (verComo || !usuario || !pode(usuario, ACAO_VER_COMO, CAPACIDADE_VER_COMO)) return null;

  const lidas: FuncaoLida[] = (dados?.itens ?? []).map((f) => ({ chave: String(f['chave']), nome: String(f['nome'] ?? f['chave']), ativo: f['ativo'] !== false }));
  // Empresa ainda sem funções configuradas: vale a sugestão dos módulos (igual ao servidor).
  const funcoes = lidas.length > 0 ? lidas : Object.keys(matrizSugerida()).map((chave) => ({ chave, nome: rotuloPapel(chave) }));
  const opcoes = opcoesDeFuncao(funcoes);
  const avisoParcial = textoListaParcial(dados?.total, dados?.itens.length, 'funções', 'nem todas aparecem na lista.');

  async function comecar() {
    setEnviando(true);
    try {
      await pedir('/acesso/ver-como', { metodo: 'POST', corpo: { empresa_id: empresa, funcao } });
      await recarregar();
      setAberto(false);
      window.location.assign('/');
    } catch (e) {
      toast.error((e as ErroDeApi).message ?? 'Não foi possível começar.');
    } finally { setEnviando(false); }
  }

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className={className ?? 'min-h-10 w-full'}><Eye /> Ver como…</Button>
      </DialogTrigger>
      <DialogContent className="">
        <DialogHeader className="">
          <DialogTitle className="">Ver como outra função</DialogTitle>
          <DialogDescription className="">Vê o sistema exatamente como essa função o vê, só em leitura. Termina ao sair ou passada 1 hora.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {admin && <SeletorEmpresa id="ver-como-empresa" valor={empresaId || empresaAtiva} aoMudar={(v: string) => { setEmpresaId(v); setFuncao(''); }} rotuloVazio="Escolher empresa…" invalido={false} className="w-full" />}
          <SeletorSimples id="ver-como-funcao" valor={funcao} aoMudar={setFuncao} opcoes={opcoes} rotuloVazio="Escolher função…" placeholder="Escolher função…" invalido={false} desativado={!empresa} className="w-full" />
        </div>
        {avisoParcial && <p role="status" className="bg-muted text-muted-foreground rounded-lg px-3 py-2 text-xs">{avisoParcial}</p>}
        <DialogFooter className="">
          <Button variant="default" size="default" className="" disabled={enviando || !podeComecarVerComo(empresa, funcao)} onClick={comecar}>Começar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
