'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, Pencil, Trash2, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { icone } from '@/components/recurso/icones';
import { useConfirmar } from '@/components/app/confirmacao';
import { useSessao } from '@/components/app/sessao';
import { recursos } from '@/lib/api';
import { RECURSOS } from '@/nucleo/registro';
import { pode } from '@/nucleo/permissoes';
import { rotaEditar, rotaLista } from '@/lib/rotas';

/**
 * Botões de uma ficha: as ações padrão (editar, arquivar, restaurar, excluir) e as ações
 * próprias que o módulo declarou em def.acoes. `aoSegredo` recebe valores a mostrar uma vez.
 */
export function AcoesRegistro({ recurso, registro, aoMudar, aoSegredo }) {
  const def = RECURSOS[recurso];
  const router = useRouter();
  const confirmar = useConfirmar();
  const { usuario } = useSessao();
  const nome = registro[def.campoTitulo];

  const executar = async (fn, mensagem) => {
    try {
      const r = await fn();
      if (mensagem) toast.success(mensagem);
      return r ?? true;
    } catch (e) {
      toast.error(e.message);
      return null;
    }
  };

  const arquivar = async () => {
    const usos = registro._usos ?? [];
    const aviso = usos.length ? ` Ainda é usado em: ${usos.map((u) => `${u.total} ${u.rotulo}`).join(', ')}.` : '';
    if (!(await confirmar({ titulo: `Arquivar ${nome}?`, texto: `Deixa de aparecer nas listas, mas pode ser restaurado.${aviso}`, rotulo: 'Arquivar' }))) return;
    if (await executar(() => recursos.arquivar(recurso, registro.id), 'Registro arquivado.')) aoMudar();
  };
  const restaurar = async () => {
    if (await executar(() => recursos.restaurar(recurso, registro.id), 'Registro restaurado.')) aoMudar();
  };
  const excluir = async () => {
    if (!(await confirmar({ titulo: `Excluir ${nome} definitivamente?`, texto: 'Esta ação não pode ser desfeita.', rotulo: 'Excluir', perigo: true }))) return;
    if (await executar(() => recursos.excluir(recurso, registro.id), 'Registro excluído.')) router.push(rotaLista(recurso));
  };
  const acaoPropria = async (a) => {
    if (a.confirmar && !(await confirmar({ ...a.confirmar, titulo: `${a.confirmar.titulo} (${nome})` }))) return;
    const r = await executar(() => recursos.acao(recurso, registro.id, a.chave), `${a.rotulo}: feito.`);
    if (r?._segredo) aoSegredo(r._segredo);
    if (r) aoMudar();
  };

  const proprias = def.acoes.filter((a) => pode(usuario, a.permissao ?? 'editar', recurso) && (!a.visivel || a.visivel(registro, usuario)));

  return (
    <>
      {proprias.map((a) => {
        const Icone = icone(a.icone, Zap);
        return <Button key={a.chave} variant="outline" onClick={() => acaoPropria(a)}><Icone /> {a.rotulo}</Button>;
      })}
      {!registro.arquivado && pode(usuario, 'arquivar', recurso) && <Button variant="outline" onClick={arquivar}><Archive /> Arquivar</Button>}
      {registro.arquivado && pode(usuario, 'arquivar', recurso) && <Button variant="outline" onClick={restaurar}><ArchiveRestore /> Restaurar</Button>}
      {registro.arquivado && pode(usuario, 'excluir', recurso) && <Button variant="destructive" onClick={excluir}><Trash2 /> Excluir</Button>}
      {!registro.arquivado && pode(usuario, 'editar', recurso) && (
        <Button asChild><Link href={rotaEditar(recurso, registro.id)}><Pencil /> Editar</Link></Button>
      )}
    </>
  );
}
