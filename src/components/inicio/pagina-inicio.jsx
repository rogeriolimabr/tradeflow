'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Carregando } from '@/components/comum/carregando';
import { PainelQualidade } from '@/components/recurso/painel-qualidade';
import { useNavegacao } from '@/components/app/use-navegacao';
import { useSessao } from '@/components/app/sessao';
import { useModulos } from '@/components/app/use-modulos';
import { GradeModulos } from '@/components/modulos/grade-modulos';
import { InicioSupervisor } from './inicio-supervisor';

/**
 * "/" decide pelo perfil: campo → Hoje (/campo); equipa → cartões dos módulos e, abaixo, pendências e equipa;
 * consulta → cartões dos módulos (ou, com um só módulo, entra direto nele) e, abaixo, a qualidade dos dados.
 */
export function PaginaInicio() {
  const router = useRouter();
  const { perfil, inicio } = useNavegacao();
  const { admin, empresaAtiva } = useSessao();
  const { visiveis, entrada, destinoUnico } = useModulos();
  const entraDireto = perfil === 'consulta' && destinoUnico;
  useEffect(() => {
    if (perfil === 'campo') router.replace(inicio);
    else if (entraDireto) router.replace(entraDireto);
  }, [perfil, inicio, entraDireto, router]);
  if (perfil === 'campo' || entraDireto) return <Carregando />;
  const grade = visiveis.length > 1 && <GradeModulos modulos={visiveis} destino={entrada} />;
  if (perfil === 'equipa') return <div className="flex flex-col gap-6">{grade}<InicioSupervisor /></div>;
  return (
    <div className="flex flex-col gap-6">
      {grade}
      {admin && !empresaAtiva && (
        <p role="note" className="rounded-xl border border-dashed p-4 text-sm">
          Escolha uma empresa no seletor do topo para ver a operação do dia (pendências e equipa). Sem empresa, vê a qualidade dos cadastros de todas.
        </p>
      )}
      <PainelQualidade />
    </div>
  );
}
