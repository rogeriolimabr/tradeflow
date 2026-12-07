'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Carregando } from '@/components/comum/carregando';
import { PainelQualidade } from '@/components/recurso/painel-qualidade';
import { useNavegacao } from '@/components/app/use-navegacao';
import { useSessao } from '@/components/app/sessao';
import { InicioSupervisor } from './inicio-supervisor';

/** "/" decide pelo perfil: campo → Hoje (/campo); equipa → início com pendências e equipa; consulta → qualidade dos dados. */
export function PaginaInicio() {
  const router = useRouter();
  const { perfil, inicio } = useNavegacao();
  const { admin, empresaAtiva } = useSessao();
  useEffect(() => { if (perfil === 'campo') router.replace(inicio); }, [perfil, inicio, router]);
  if (perfil === 'campo') return <Carregando />;
  if (perfil === 'equipa') return <InicioSupervisor />;
  return (
    <div className="flex flex-col gap-4">
      {admin && !empresaAtiva && (
        <p role="note" className="rounded-xl border border-dashed p-4 text-sm">
          Escolha uma empresa no seletor do topo para ver a operação do dia (pendências e equipa). Sem empresa, vê a qualidade dos cadastros de todas.
        </p>
      )}
      <PainelQualidade />
    </div>
  );
}
